import { expect } from "chai";
import { network } from "hardhat";

const { networkHelpers, ethers } = await network.create();

const QUESTION = "Какой фрукт оставить в столовой?";
const VARIANTS = ["Яблоки", "Груши", "Апельсины"];

async function deployFixture() {
  const [chairperson, alice, bob, carol] = await ethers.getSigners();
  const poll = await ethers.deployContract("SingleChoicePoll", [QUESTION, VARIANTS]);
  await poll.waitForDeployment();
  return { poll, chairperson, alice, bob, carol };
}

describe("SingleChoicePoll", function () {
  describe("Deployment", function () {
    it("Should store the question and the list of variants", async function () {
      const { poll } = await networkHelpers.loadFixture(deployFixture);
      expect(await poll.question()).to.equal(QUESTION);
      const results = await poll.getResults();
      expect(results.map(variant => variant.name)).to.deep.equal(VARIANTS);
      expect(results.map(variant => variant.votes)).to.deep.equal([0n, 0n, 0n]);
    });

    it("Should appoint the deployer as the chairperson", async function () {
      const { poll, chairperson } = await networkHelpers.loadFixture(deployFixture);
      expect(await poll.chairperson()).to.equal(chairperson.address);
    });

    it("Should start as an open poll without votes", async function () {
      const { poll } = await networkHelpers.loadFixture(deployFixture);
      expect(await poll.ended()).to.equal(false);
      expect(await poll.totalVotes()).to.equal(0n);
    });
  });

  describe("vote", function () {
    it("Should count a vote for the chosen variant", async function () {
      const { poll, alice } = await networkHelpers.loadFixture(deployFixture);
      await poll.connect(alice).vote(1);
      const results = await poll.getResults();
      expect(results[1].votes).to.equal(1n);
      expect(await poll.totalVotes()).to.equal(1n);
    });

    it("Should count votes from different addresses independently", async function () {
      const { poll, alice, bob, carol } = await networkHelpers.loadFixture(deployFixture);
      await poll.connect(alice).vote(0);
      await poll.connect(bob).vote(2);
      await poll.connect(carol).vote(0);
      const results = await poll.getResults();
      expect(results.map(variant => variant.votes)).to.deep.equal([2n, 0n, 1n]);
      expect(await poll.totalVotes()).to.equal(3n);
    });

    it("Should remember which variant each address chose", async function () {
      const { poll, alice, bob } = await networkHelpers.loadFixture(deployFixture);
      await poll.connect(alice).vote(2);
      await poll.connect(bob).vote(0);
      expect(await poll.getChoice(alice.address)).to.equal(2n);
      expect(await poll.getChoice(bob.address)).to.equal(0n);
    });
  });

  describe("Events", function () {
    it("Should emit Voted with the voter, the variant and the new counters", async function () {
      const { poll, alice } = await networkHelpers.loadFixture(deployFixture);
      await expect(poll.connect(alice).vote(2)).to.emit(poll, "Voted").withArgs(alice.address, 2, 1, 1);
    });

    it("Should put the up-to-date counters into Voted", async function () {
      const { poll, alice, bob } = await networkHelpers.loadFixture(deployFixture);
      await poll.connect(alice).vote(1);
      await expect(poll.connect(bob).vote(1)).to.emit(poll, "Voted").withArgs(bob.address, 1, 2, 2);
    });

    it("Should emit PollEnded when the chairperson ends the poll", async function () {
      const { poll, chairperson } = await networkHelpers.loadFixture(deployFixture);
      await expect(poll.connect(chairperson).endPoll()).to.emit(poll, "PollEnded").withArgs(chairperson.address);
    });
  });

  describe("Require checks", function () {
    it("Should reject a second vote from the same address", async function () {
      const { poll, alice } = await networkHelpers.loadFixture(deployFixture);
      await poll.connect(alice).vote(0);
      await expect(poll.connect(alice).vote(1)).to.be.revertedWith("Already voted");
      const results = await poll.getResults();
      expect(results[1].votes).to.equal(0n);
      expect(await poll.totalVotes()).to.equal(1n);
    });

    it("Should reject a vote for a non-existent variant", async function () {
      const { poll, alice } = await networkHelpers.loadFixture(deployFixture);
      await expect(poll.connect(alice).vote(3)).to.be.revertedWith("No such variant");
      await expect(poll.connect(alice).vote(255)).to.be.revertedWith("No such variant");
      expect(await poll.getChoice(alice.address)).to.equal(-1n);
    });

    it("Should reject a vote after the poll is ended", async function () {
      const { poll, chairperson, alice } = await networkHelpers.loadFixture(deployFixture);
      await poll.connect(chairperson).endPoll();
      await expect(poll.connect(alice).vote(0)).to.be.revertedWith("Poll is ended");
      expect(await poll.totalVotes()).to.equal(0n);
    });

    it("Should reject endPoll from anybody except the chairperson", async function () {
      const { poll, alice } = await networkHelpers.loadFixture(deployFixture);
      await expect(poll.connect(alice).endPoll()).to.be.revertedWith("Not a chairperson");
      expect(await poll.ended()).to.equal(false);
    });

    it("Should reject a repeated endPoll", async function () {
      const { poll, chairperson } = await networkHelpers.loadFixture(deployFixture);
      await poll.connect(chairperson).endPoll();
      await expect(poll.connect(chairperson).endPoll()).to.be.revertedWith("Already ended");
    });
  });

  describe("Deployment checks", function () {
    it("Should reject an empty question", async function () {
      await expect(ethers.deployContract("SingleChoicePoll", ["", VARIANTS])).to.be.revertedWith("Question is empty");
    });

    it("Should reject fewer than two variants", async function () {
      await expect(ethers.deployContract("SingleChoicePoll", [QUESTION, ["Только один"]])).to.be.revertedWith(
        "Bad number of variants",
      );
    });

    it("Should reject more than ten variants", async function () {
      const eleven = Array.from({ length: 11 }, (_, i) => `Вариант ${i + 1}`);
      await expect(ethers.deployContract("SingleChoicePoll", [QUESTION, eleven])).to.be.revertedWith(
        "Bad number of variants",
      );
    });

    it("Should reject an empty variant", async function () {
      await expect(ethers.deployContract("SingleChoicePoll", [QUESTION, ["Яблоки", ""]])).to.be.revertedWith(
        "Variant is empty",
      );
    });
  });

  describe("Read functions", function () {
    it("getResults should return the votes and percentages of every variant", async function () {
      const { poll, alice, bob, carol } = await networkHelpers.loadFixture(deployFixture);
      await poll.connect(alice).vote(0);
      await poll.connect(bob).vote(0);
      await poll.connect(carol).vote(2);
      const results = await poll.getResults();
      expect(results.map(variant => [variant.votes, variant.percent])).to.deep.equal([
        [2n, 67n],
        [0n, 0n],
        [1n, 33n],
      ]);
    });

    it("getResults should report zero percentages before the first vote", async function () {
      const { poll } = await networkHelpers.loadFixture(deployFixture);
      const results = await poll.getResults();
      expect(results.map(variant => variant.percent)).to.deep.equal([0n, 0n, 0n]);
    });

    it("getChoice should return -1 for an address that has not voted", async function () {
      const { poll, alice } = await networkHelpers.loadFixture(deployFixture);
      expect(await poll.getChoice(alice.address)).to.equal(-1n);
    });

    it("percentOf should round to the nearest integer and return 0 for an empty poll", async function () {
      const { poll } = await networkHelpers.loadFixture(deployFixture);
      expect(await poll.percentOf(1, 3)).to.equal(33n);
      expect(await poll.percentOf(2, 3)).to.equal(67n);
      expect(await poll.percentOf(3, 8)).to.equal(38n);
      expect(await poll.percentOf(1, 8)).to.equal(13n);
      expect(await poll.percentOf(0, 0)).to.equal(0n);
    });
  });
});
