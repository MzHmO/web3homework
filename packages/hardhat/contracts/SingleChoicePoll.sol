// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.19;

contract SingleChoicePoll {
    struct VariantView {
        string name;
        uint32 votes;
        uint8 percent;
    }

    struct Variant {
        string name;
        uint32 votes;
    }

    uint8 public constant MAX_VARIANTS = 10;

    string public question;
    address public chairperson;
    bool public ended;
    uint32 public totalVotes;

    Variant[] private variants;
    mapping(address => uint8) private choice;

    event Voted(address indexed voter, uint8 indexed variantId, uint32 variantVotes, uint32 totalVotes);
    event PollEnded(address indexed by);

    modifier onlyChairperson() {
        require(msg.sender == chairperson, "Not a chairperson");
        _;
    }

    constructor(string memory _question, string[] memory _names) {
        require(bytes(_question).length > 0, "Question is empty");
        require(_names.length >= 2 && _names.length <= MAX_VARIANTS, "Bad number of variants");
        chairperson = msg.sender;
        question = _question;
        for (uint256 i = 0; i < _names.length; i++) {
            require(bytes(_names[i]).length > 0, "Variant is empty");
            variants.push(Variant(_names[i], 0));
        }
    }

    function vote(uint8 variantId) external {
        require(!ended, "Poll is ended");
        require(variantId < variants.length, "No such variant");
        require(choice[msg.sender] == 0, "Already voted");
        choice[msg.sender] = variantId + 1;
        ++variants[variantId].votes;
        ++totalVotes;
        emit Voted(msg.sender, variantId, variants[variantId].votes, totalVotes);
    }

    function endPoll() external onlyChairperson {
        require(!ended, "Already ended");
        ended = true;
        emit PollEnded(msg.sender);
    }

    function getResults() external view returns (VariantView[] memory) {
        VariantView[] memory result = new VariantView[](variants.length);
        for (uint256 i = 0; i < variants.length; i++) {
            result[i] = VariantView(
                variants[i].name,
                variants[i].votes,
                uint8(percentOf(variants[i].votes, totalVotes))
            );
        }
        return result;
    }

    function getChoice(address voter) external view returns (int256) {
        return choice[voter] == 0 ? -1 : int256(uint256(choice[voter] - 1));
    }

    function percentOf(uint32 votes, uint32 total) public pure returns (uint256) {
        return total == 0 ? 0 : (uint256(votes) * 100 + total / 2) / total;
    }
}
