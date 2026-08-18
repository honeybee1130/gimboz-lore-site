const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const TRAPDOOR = "0x000000000000000000000000000000000000dEaD";
const Category = { Avatar: 0, Wearable: 1, Accessory: 2, EventCostume: 3 };

describe("GimbozReliquary", () => {
  async function deploy() {
    const [owner, vault, collector, winner] = await ethers.getSigners();
    const Reliquary = await ethers.getContractFactory("GimbozReliquary");
    const reliquary = await Reliquary.deploy(
      "https://relics.gimboz.example/api/relics/",
      vault.address
    );
    return { reliquary, owner, vault, collector, winner };
  }

  async function deployWithDrops() {
    const ctx = await deploy();
    const { reliquary } = ctx;
    // id 1: avatar drop of 50 @ 10 APE
    await reliquary.createDrop(
      Category.Avatar, 50, ethers.parseEther("10"), true, "Vestment of the Split"
    );
    // id 2: accessory for 10 @ 2 APE
    await reliquary.createDrop(
      Category.Accessory, 10, ethers.parseEther("2"), true, "Censer of Standing"
    );
    // id 3: forged evolution, transmute-only (mint closed), cap 25
    await reliquary.createDrop(
      Category.Avatar, 25, 0, false, "Vestment, Sealed by the Ice King"
    );
    return ctx;
  }

  describe("drops", () => {
    it("creates categorized, supply-capped drops with sequential ids", async () => {
      const { reliquary } = await loadFixture(deployWithDrops);
      const d1 = await reliquary.drops(1);
      expect(d1.category).to.equal(Category.Avatar);
      expect(d1.maxSupply).to.equal(50);
      expect(d1.label).to.equal("Vestment of the Split");
      const d2 = await reliquary.drops(2);
      expect(d2.category).to.equal(Category.Accessory);
      expect(await reliquary.nextDropId()).to.equal(4);
    });

    it("serves per-id metadata URIs from the API base", async () => {
      const { reliquary } = await loadFixture(deployWithDrops);
      expect(await reliquary.uri(1)).to.equal("https://relics.gimboz.example/api/relics/1");
    });

    it("caps are immutable and binding: once minted out, every path refuses", async () => {
      const { reliquary, collector, winner } = await loadFixture(deployWithDrops);
      const c = reliquary.connect(collector);
      // mint drop 2 (cap 10) fully out
      await c.mint(2, 10, { value: ethers.parseEther("20") });
      // no path can produce an 11th: public mint, owner prize, transmute output
      await expect(c.mint(2, 1, { value: ethers.parseEther("2") }))
        .to.be.revertedWithCustomError(reliquary, "SupplyExhausted");
      await expect(reliquary.awardPrize(2, winner.address, 1))
        .to.be.revertedWithCustomError(reliquary, "SupplyExhausted");
      await reliquary.createRecipe(1, 1, 2, 0);
      await c.mint(1, 1, { value: ethers.parseEther("10") });
      await expect(c.transmute(1, 1))
        .to.be.revertedWithCustomError(reliquary, "SupplyExhausted");
      // owner state changes don't move the cap
      await reliquary.setMintOpen(2, false);
      await reliquary.setMintOpen(2, true);
      const d = await reliquary.drops(2);
      expect(d.maxSupply).to.equal(10);
      expect(await reliquary.remaining(2)).to.equal(0);
    });
  });

  describe("minting (paid in native APE)", () => {
    it("mints for exact APE payment and reports remaining supply", async () => {
      const { reliquary, collector } = await loadFixture(deployWithDrops);
      await expect(
        reliquary.connect(collector).mint(1, 2, { value: ethers.parseEther("20") })
      ).to.emit(reliquary, "Minted").withArgs(1, collector.address, 2, ethers.parseEther("20"));
      expect(await reliquary.balanceOf(collector.address, 1)).to.equal(2);
      expect(await reliquary.remaining(1)).to.equal(48);
    });

    it("rejects wrong payment, closed mints, unknown drops, zero qty", async () => {
      const { reliquary, collector } = await loadFixture(deployWithDrops);
      const c = reliquary.connect(collector);
      await expect(c.mint(1, 1, { value: ethers.parseEther("9") }))
        .to.be.revertedWithCustomError(reliquary, "WrongPayment");
      await expect(c.mint(3, 1, { value: 0 }))
        .to.be.revertedWithCustomError(reliquary, "MintClosed");
      await expect(c.mint(99, 1, { value: 0 }))
        .to.be.revertedWithCustomError(reliquary, "UnknownDrop");
      await expect(c.mint(1, 0, { value: 0 }))
        .to.be.revertedWithCustomError(reliquary, "ZeroQuantity");
    });

    it("enforces the cap — 10 means 10, even mid-batch", async () => {
      const { reliquary, collector } = await loadFixture(deployWithDrops);
      const c = reliquary.connect(collector);
      await c.mint(2, 10, { value: ethers.parseEther("20") });
      await expect(c.mint(2, 1, { value: ethers.parseEther("2") }))
        .to.be.revertedWithCustomError(reliquary, "SupplyExhausted");
    });

    it("splits every fee between the Trapdoor (burn) and the Vault", async () => {
      const { reliquary, vault, collector } = await loadFixture(deployWithDrops);
      const vaultBefore = await ethers.provider.getBalance(vault.address);
      await expect(
        reliquary.connect(collector).mint(1, 1, { value: ethers.parseEther("10") })
      ).to.emit(reliquary, "ApeSunk")
        .withArgs(ethers.parseEther("5"), ethers.parseEther("5"));
      expect(await ethers.provider.getBalance(TRAPDOOR)).to.equal(ethers.parseEther("5"));
      expect((await ethers.provider.getBalance(vault.address)) - vaultBefore)
        .to.equal(ethers.parseEther("5"));
      expect(await reliquary.totalApeSunk()).to.equal(ethers.parseEther("5"));
      // the contract holds nothing — no honeypot
      expect(await ethers.provider.getBalance(reliquary.target)).to.equal(0);
    });
  });

  describe("prizes", () => {
    it("lets the owner award prize relics, counted against the same cap", async () => {
      const { reliquary, winner } = await loadFixture(deployWithDrops);
      await expect(reliquary.awardPrize(2, winner.address, 10))
        .to.emit(reliquary, "PrizeAwarded").withArgs(2, winner.address, 10);
      expect(await reliquary.balanceOf(winner.address, 2)).to.equal(10);
      await expect(reliquary.awardPrize(2, winner.address, 1))
        .to.be.revertedWithCustomError(reliquary, "SupplyExhausted");
    });

    it("only the owner can award prizes", async () => {
      const { reliquary, collector, winner } = await loadFixture(deployWithDrops);
      await expect(reliquary.connect(collector).awardPrize(1, winner.address, 1))
        .to.be.revertedWithCustomError(reliquary, "OwnableUnauthorizedAccount");
    });
  });

  describe("transmutation (forge & fusion sinks)", () => {
    it("forge: burn 2 base avatars + APE fee -> 1 sealed evolution", async () => {
      const { reliquary, collector } = await loadFixture(deployWithDrops);
      const c = reliquary.connect(collector);
      await c.mint(1, 2, { value: ethers.parseEther("20") });
      await reliquary.createRecipe(1, 2, 3, ethers.parseEther("5"));

      await expect(c.transmute(1, 1, { value: ethers.parseEther("5") }))
        .to.emit(reliquary, "Transmuted").withArgs(1, collector.address, 1);

      expect(await reliquary.balanceOf(collector.address, 1)).to.equal(0); // burned
      expect(await reliquary.balanceOf(collector.address, 3)).to.equal(1); // evolved
      // fee sunk 50/50 on top of the mint fees (10 APE of mints -> 10 sunk... etc.)
      expect(await reliquary.totalApeSunk()).to.equal(ethers.parseEther("12.5"));
    });

    it("respects the output cap and refuses inactive/unknown recipes", async () => {
      const { reliquary, collector } = await loadFixture(deployWithDrops);
      const c = reliquary.connect(collector);
      await c.mint(1, 4, { value: ethers.parseEther("40") });
      await reliquary.createRecipe(1, 2, 3, 0);
      await reliquary.setRecipeActive(1, false);
      await expect(c.transmute(1, 1)).to.be.revertedWithCustomError(reliquary, "RecipeInactive");
      await reliquary.setRecipeActive(1, true);
      await c.transmute(1, 2);
      expect(await reliquary.balanceOf(collector.address, 3)).to.equal(2);
      await expect(c.transmute(9, 1)).to.be.revertedWithCustomError(reliquary, "UnknownRecipe");
    });

    it("cannot transmute relics you do not hold", async () => {
      const { reliquary, collector } = await loadFixture(deployWithDrops);
      await reliquary.createRecipe(1, 2, 3, 0);
      await expect(reliquary.connect(collector).transmute(1, 1))
        .to.be.revertedWithCustomError(reliquary, "ERC1155InsufficientBalance");
    });
  });

  describe("living metadata (ERC-4906 signals)", () => {
    it("pokeMetadata emits MetadataUpdate for weekend costume flips", async () => {
      const { reliquary } = await loadFixture(deployWithDrops);
      await expect(reliquary.pokeMetadata(1))
        .to.emit(reliquary, "MetadataUpdate").withArgs(1);
    });

    it("setBaseURI emits a batch refresh across all drops", async () => {
      const { reliquary } = await loadFixture(deployWithDrops);
      await expect(reliquary.setBaseURI("https://relics.gimboz.example/v2/"))
        .to.emit(reliquary, "BatchMetadataUpdate").withArgs(1, 3);
      expect(await reliquary.uri(2)).to.equal("https://relics.gimboz.example/v2/2");
    });
  });

  describe("treasury policy", () => {
    it("a sealed vault never bricks mints — its share accrues, then flushes", async () => {
      const { reliquary, vault, collector } = await loadFixture(deployWithDrops);
      // a contract with no receive/fallback rejects native APE pushes;
      // a second Reliquary instance is exactly that
      const Sealed = await ethers.getContractFactory("GimbozReliquary");
      const sealed = await Sealed.deploy("x/", vault.address);
      await reliquary.setVault(sealed.target);

      // mint still succeeds; the vault leg accrues instead of reverting
      await expect(
        reliquary.connect(collector).mint(1, 1, { value: ethers.parseEther("10") })
      ).to.emit(reliquary, "VaultAccrued").withArgs(ethers.parseEther("5"));
      expect(await reliquary.vaultAccrued()).to.equal(ethers.parseEther("5"));
      // trapdoor leg still burned
      expect(await reliquary.totalApeSunk()).to.equal(ethers.parseEther("5"));

      // flush fails while the vault is still sealed
      await expect(reliquary.flushVault()).to.be.revertedWith("vault sealed");

      // repoint to a working vault; anyone can flush the accrued APE
      await reliquary.setVault(vault.address);
      const before = await ethers.provider.getBalance(vault.address);
      await expect(reliquary.connect(collector).flushVault())
        .to.emit(reliquary, "VaultFlushed").withArgs(ethers.parseEther("5"));
      expect((await ethers.provider.getBalance(vault.address)) - before)
        .to.equal(ethers.parseEther("5"));
      expect(await reliquary.vaultAccrued()).to.equal(0);
      expect(await ethers.provider.getBalance(reliquary.target)).to.equal(0);
    });

    it("burn share is adjustable but capped at 100%", async () => {
      const { reliquary, vault, collector } = await loadFixture(deployWithDrops);
      await expect(reliquary.setBurnBps(10001)).to.be.revertedWith("bps > 100%");
      await reliquary.setBurnBps(10000); // full trapdoor mode
      const vaultBefore = await ethers.provider.getBalance(vault.address);
      await reliquary.connect(collector).mint(2, 1, { value: ethers.parseEther("2") });
      expect(await ethers.provider.getBalance(vault.address)).to.equal(vaultBefore);
      expect(await reliquary.totalApeSunk()).to.equal(ethers.parseEther("2"));
    });
  });
});
