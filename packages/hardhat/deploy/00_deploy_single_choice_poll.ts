import { deployScript, artifacts } from "../rocketh/deploy.js";

const QUESTION = "Какая часть курса «Основы технологии блокчейн» понравилась больше всего?";
const VARIANTS = [
  "Смарт-контракты на Solidity",
  "Тестирование в Hardhat",
  "Фронтенд на Scaffold-ETH-2",
  "Работа с MetaMask",
  "Безопасность смарт-контрактов",
];

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const poll = await env.deploy("SingleChoicePoll", {
      account: deployer,
      artifact: artifacts.SingleChoicePoll,
      args: [QUESTION, VARIANTS],
    });

    const chairperson = await env.read(poll, { functionName: "chairperson" });
    console.log("SingleChoicePoll deployed at:", poll.address);
    console.log("   question:", QUESTION);
    console.log("   variants:", VARIANTS.length, "| chairperson:", chairperson);
  },
  {
    tags: ["SingleChoicePoll"],
  },
);
