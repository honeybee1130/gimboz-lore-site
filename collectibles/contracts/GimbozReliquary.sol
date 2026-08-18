// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title GimbozReliquary — collectible drops for the Order of the Swamp
/// @notice ERC-1155 drop contract designed for ApeChain, where APE is the
///         native gas token: every payable amount in this contract is APE.
///
///         Each token id is a "drop" — a supply-capped relic under one of four
///         categories (Avatar / Wearable / Accessory / EventCostume). Metadata
///         is served from an offchain API whose JSON carries an `mml` field,
///         so a relic's 3D form can change (weekend costumes, evolutions)
///         without any onchain write; ERC-4906 events signal marketplaces to
///         re-read.
///
///         APE sink policy: every fee is split between the Trapdoor (a
///         provable burn — the dead address) and the Community Vault. The
///         split is public, the burn total is a public counter.
///
///         Scarcity policy: maxSupply is fixed at drop creation. There is no
///         function to raise it. 50 means 50.
contract GimbozReliquary is ERC1155, Ownable, ReentrancyGuard {
    using Strings for uint256;

    enum Category {
        Avatar,
        Wearable,
        Accessory,
        EventCostume
    }

    struct Drop {
        Category category;
        uint64 maxSupply;
        uint64 minted;
        uint128 priceApe; // native APE (wei) per unit
        bool mintOpen;
        string label;
    }

    /// @dev A transmutation recipe: burn `inputAmount` of `inputId` plus an
    ///      APE fee, receive 1 of `outputId`. inputAmount 1 = forge/evolve,
    ///      inputAmount 2+ = fusion. Output supply still respects its cap.
    struct Recipe {
        uint256 inputId;
        uint64 inputAmount;
        uint256 outputId;
        uint128 feeApe;
        bool active;
    }

    /// @notice Where sunk APE goes to die. Provable, watchable, final.
    address public constant TRAPDOOR = 0x000000000000000000000000000000000000dEaD;

    string public baseURI;
    address public vault;
    uint16 public burnBps; // share of every APE fee sent to the Trapdoor
    uint256 public totalApeSunk;
    uint256 public vaultAccrued; // APE owed to the vault after a failed push

    uint256 public nextDropId = 1;
    uint256 public nextRecipeId = 1;
    mapping(uint256 => Drop) public drops;
    mapping(uint256 => Recipe) public recipes;

    // ERC-4906 (metadata refresh signals; defined inline because the OZ
    // interface targets ERC-721)
    event MetadataUpdate(uint256 _tokenId);
    event BatchMetadataUpdate(uint256 _fromTokenId, uint256 _toTokenId);

    event DropCreated(
        uint256 indexed id, Category category, uint64 maxSupply, uint128 priceApe, string label
    );
    event MintOpenSet(uint256 indexed id, bool open);
    event Minted(uint256 indexed id, address indexed to, uint64 qty, uint256 paidApe);
    event PrizeAwarded(uint256 indexed id, address indexed to, uint64 qty);
    event RecipeCreated(
        uint256 indexed id, uint256 inputId, uint64 inputAmount, uint256 outputId, uint128 feeApe
    );
    event RecipeActiveSet(uint256 indexed id, bool active);
    event Transmuted(uint256 indexed recipeId, address indexed who, uint256 times);
    event ApeSunk(uint256 toTrapdoor, uint256 toVault);
    event VaultAccrued(uint256 amount);
    event VaultFlushed(uint256 amount);

    error UnknownDrop();
    error MintClosed();
    error SupplyExhausted();
    error WrongPayment();
    error UnknownRecipe();
    error RecipeInactive();
    error ZeroQuantity();

    constructor(string memory baseURI_, address vault_) ERC1155("") Ownable(msg.sender) {
        require(vault_ != address(0), "vault required");
        baseURI = baseURI_;
        vault = vault_;
        burnBps = 5000; // default: half of every fee is provably sunk
    }

    // ---------------------------------------------------------------- views

    function uri(uint256 id) public view override returns (string memory) {
        return string.concat(baseURI, id.toString());
    }

    function remaining(uint256 id) external view returns (uint64) {
        Drop storage d = _drop(id);
        return d.maxSupply - d.minted;
    }

    // ---------------------------------------------------------------- drops

    /// @notice Create a supply-capped drop. The cap can never be raised.
    function createDrop(
        Category category,
        uint64 maxSupply,
        uint128 priceApe,
        bool mintOpen,
        string calldata label
    ) external onlyOwner returns (uint256 id) {
        require(maxSupply > 0, "cap required");
        id = nextDropId++;
        drops[id] = Drop({
            category: category,
            maxSupply: maxSupply,
            minted: 0,
            priceApe: priceApe,
            mintOpen: mintOpen,
            label: label
        });
        emit DropCreated(id, category, maxSupply, priceApe, label);
    }

    function setMintOpen(uint256 id, bool open) external onlyOwner {
        _drop(id).mintOpen = open;
        emit MintOpenSet(id, open);
    }

    /// @notice Public mint, paid in native APE. Exact payment required.
    function mint(uint256 id, uint64 qty) external payable nonReentrant {
        if (qty == 0) revert ZeroQuantity();
        Drop storage d = _drop(id);
        if (!d.mintOpen) revert MintClosed();
        if (uint256(d.minted) + qty > d.maxSupply) revert SupplyExhausted();
        if (msg.value != uint256(d.priceApe) * qty) revert WrongPayment();
        d.minted += qty;
        _sink(msg.value);
        _mint(msg.sender, id, qty, "");
        emit Minted(id, msg.sender, qty, msg.value);
    }

    /// @notice Owner-paid prize payout (tournament winners etc). Counts
    ///         against the same cap — prizes are not printed on the side.
    function awardPrize(uint256 id, address to, uint64 qty) external onlyOwner {
        if (qty == 0) revert ZeroQuantity();
        Drop storage d = _drop(id);
        if (uint256(d.minted) + qty > d.maxSupply) revert SupplyExhausted();
        d.minted += qty;
        _mint(to, id, qty, "");
        emit PrizeAwarded(id, to, qty);
    }

    // -------------------------------------------------------- transmutation

    function createRecipe(uint256 inputId, uint64 inputAmount, uint256 outputId, uint128 feeApe)
        external
        onlyOwner
        returns (uint256 id)
    {
        _drop(inputId);
        _drop(outputId);
        require(inputAmount > 0, "input required");
        id = nextRecipeId++;
        recipes[id] =
            Recipe({inputId: inputId, inputAmount: inputAmount, outputId: outputId, feeApe: feeApe, active: true});
        emit RecipeCreated(id, inputId, inputAmount, outputId, feeApe);
    }

    function setRecipeActive(uint256 id, bool active) external onlyOwner {
        if (recipes[id].inputAmount == 0) revert UnknownRecipe();
        recipes[id].active = active;
        emit RecipeActiveSet(id, active);
    }

    /// @notice Burn inputs + APE fee, receive the output relic. `times` lets a
    ///         holder run the same recipe repeatedly in one transaction.
    function transmute(uint256 recipeId, uint256 times) external payable nonReentrant {
        if (times == 0) revert ZeroQuantity();
        Recipe storage r = recipes[recipeId];
        if (r.inputAmount == 0) revert UnknownRecipe();
        if (!r.active) revert RecipeInactive();
        if (msg.value != uint256(r.feeApe) * times) revert WrongPayment();

        Drop storage out = drops[r.outputId];
        if (out.minted + times > out.maxSupply) revert SupplyExhausted();
        out.minted += uint64(times);

        _burn(msg.sender, r.inputId, uint256(r.inputAmount) * times);
        if (msg.value > 0) _sink(msg.value);
        _mint(msg.sender, r.outputId, times, "");
        emit Transmuted(recipeId, msg.sender, times);
    }

    // ------------------------------------------------------------- metadata

    /// @notice Signal marketplaces that a relic's offchain form changed
    ///         (weekend costume flips, evolutions). The actual change is an
    ///         offchain metadata/MML edit — this is just the bell.
    function pokeMetadata(uint256 id) external onlyOwner {
        _drop(id);
        emit MetadataUpdate(id);
    }

    function setBaseURI(string calldata newBase) external onlyOwner {
        baseURI = newBase;
        emit BatchMetadataUpdate(1, nextDropId - 1);
    }

    // ------------------------------------------------------------- treasury

    function setVault(address newVault) external onlyOwner {
        require(newVault != address(0), "vault required");
        vault = newVault;
    }

    function setBurnBps(uint16 newBps) external onlyOwner {
        require(newBps <= 10_000, "bps > 100%");
        burnBps = newBps;
    }

    /// @notice Retry delivery of APE that accrued while the vault was
    ///         rejecting pushes. Callable by anyone; goes to the current vault.
    function flushVault() external nonReentrant {
        uint256 amount = vaultAccrued;
        require(amount > 0, "nothing accrued");
        vaultAccrued = 0;
        (bool ok,) = vault.call{value: amount}("");
        require(ok, "vault sealed");
        emit VaultFlushed(amount);
    }

    /// @dev Split an APE fee between the Trapdoor (burn) and the Vault. A
    ///      vault that rejects the push must never brick mints, so its share
    ///      accrues in the contract for a later flushVault() instead.
    function _sink(uint256 amount) internal {
        uint256 toTrapdoor = (amount * burnBps) / 10_000;
        uint256 toVault = amount - toTrapdoor;
        totalApeSunk += toTrapdoor;
        if (toTrapdoor > 0) {
            (bool ok,) = TRAPDOOR.call{value: toTrapdoor}("");
            require(ok, "trapdoor jammed");
        }
        if (toVault > 0) {
            (bool ok,) = vault.call{value: toVault}("");
            if (!ok) {
                vaultAccrued += toVault;
                emit VaultAccrued(toVault);
            }
        }
        emit ApeSunk(toTrapdoor, toVault);
    }

    function _drop(uint256 id) internal view returns (Drop storage d) {
        d = drops[id];
        if (d.maxSupply == 0) revert UnknownDrop();
    }
}
