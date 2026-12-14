import { useAccount } from "wagmi";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";

export const usePollData = () => {
  const { address: connectedAddress } = useAccount();

  const { data: question } = useScaffoldReadContract({
    contractName: "SingleChoicePoll",
    functionName: "question",
  });

  const { data: ended } = useScaffoldReadContract({
    contractName: "SingleChoicePoll",
    functionName: "ended",
  });

  const { data: chairperson } = useScaffoldReadContract({
    contractName: "SingleChoicePoll",
    functionName: "chairperson",
  });

  const { data: results, refetch: refetchResults } = useScaffoldReadContract({
    contractName: "SingleChoicePoll",
    functionName: "getResults",
  });

  const { data: myChoice, refetch: refetchChoice } = useScaffoldReadContract({
    contractName: "SingleChoicePoll",
    functionName: "getChoice",
    args: [connectedAddress],
  });

  const totalVotes = results?.reduce((sum, variant) => sum + variant.votes, 0);

  const refresh = () => {
    refetchResults();
    refetchChoice();
  };

  return { question, ended, chairperson, results, myChoice, totalVotes, refresh, connectedAddress };
};
