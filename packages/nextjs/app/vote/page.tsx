"use client";

import type { SyntheticEvent } from "react";
import { useState } from "react";
import Link from "next/link";
import { Address } from "@scaffold-ui/components";
import type { NextPage } from "next";
import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";
import { PollBoard } from "~~/components/PollBoard";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { usePollData } from "~~/hooks/usePollData";
import { getParsedError } from "~~/utils/scaffold-eth";

type TxStatus =
  | { state: "idle" }
  | { state: "pending"; text: string }
  | { state: "success"; text: string; hash?: `0x${string}` }
  | { state: "error"; text: string };

const REASONS: Record<string, string> = {
  "Already voted": "этот адрес уже проголосовал",
  "Poll is ended": "опрос завершён",
  "No such variant": "варианта с таким номером нет",
  "Not a chairperson": "завершить опрос может только организатор",
};

const NOT_SENT = "Transaction was not sent";

const revertReason = (error: unknown): string | undefined => {
  const texts: string[] = [];
  for (let err: unknown = error; typeof err === "object" && err !== null; err = (err as { cause?: unknown }).cause) {
    const { message, shortMessage, details } = err as Record<string, unknown>;
    for (const text of [message, shortMessage, details]) {
      if (typeof text === "string") texts.push(text);
    }
  }
  return texts.join("\n").match(/reverted with reason string '([^']*)'/)?.[1];
};

const describeError = (error: unknown): string => {
  if (error instanceof Error && error.message === NOT_SENT) {
    return "Транзакция не отправлена. Проверьте, что кошелёк подключён к сети Hardhat.";
  }
  const cause =
    error instanceof BaseError
      ? error.walk(e => e instanceof UserRejectedRequestError || e instanceof ContractFunctionRevertedError)
      : undefined;
  if (cause instanceof UserRejectedRequestError) return "Вы отклонили запрос в кошельке — транзакция не отправлена.";
  const reason =
    (cause instanceof ContractFunctionRevertedError ? cause.data?.args?.[0] : undefined) ?? revertReason(error);
  if (typeof reason === "string") {
    return `Смарт-контракт отклонил транзакцию: «${reason}» — ${REASONS[reason] ?? ""}`;
  }
  if (error instanceof Error && error.message === "Transaction reverted") {
    return "Смарт-контракт отклонил транзакцию при исполнении в блокчейне — состояние опроса не изменилось.";
  }
  return getParsedError(error);
};

const TxNotice = ({ status }: { status: TxStatus }) => {
  if (status.state === "idle") return null;
  const frame = {
    pending: "border-info bg-info/10",
    success: "border-success bg-success/10",
    error: "border-error bg-error/10",
  };
  return (
    <div
      className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 mb-6 ${frame[status.state]}`}
      role={status.state === "error" ? "alert" : "status"}
    >
      {status.state === "pending" && <span className="loading loading-spinner text-info" />}
      {status.state === "success" && <span>✅</span>}
      {status.state === "error" && <span>⚠️</span>}
      <span>{status.text}</span>
      {status.state === "success" && status.hash && (
        <Link href={`/blockexplorer/transaction/${status.hash}`} className="link text-sm">
          Открыть транзакцию в Block Explorer
        </Link>
      )}
    </div>
  );
};

const VotePage: NextPage = () => {
  const { question, ended, chairperson, results, myChoice, totalVotes, refresh, connectedAddress } = usePollData();
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "SingleChoicePoll" });

  const [selected, setSelected] = useState<number | null>(null);
  const [voteStatus, setVoteStatus] = useState<TxStatus>({ state: "idle" });
  const [endStatus, setEndStatus] = useState<TxStatus>({ state: "idle" });

  const hasVoted = myChoice !== undefined && myChoice >= 0n;
  const votingLocked = ended || hasVoted;
  const canVote = !!connectedAddress && !votingLocked && selected !== null && !isMining;
  const isChairperson =
    !!connectedAddress && !!chairperson && connectedAddress.toLowerCase() === chairperson.toLowerCase();

  const submitVote = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selected === null || !results) return;
    try {
      setVoteStatus({
        state: "pending",
        text: "Транзакция в работе: подтвердите её в MetaMask и дождитесь включения в блок…",
      });
      const hash = await writeContractAsync({ functionName: "vote", args: [selected] });
      if (!hash) throw new Error(NOT_SENT);
      setVoteStatus({ state: "success", text: `Ваш голос за «${results[selected].name}» принят.`, hash });
      setSelected(null);
      refresh();
    } catch (error) {
      setVoteStatus({ state: "error", text: describeError(error) });
    }
  };

  const endPoll = async () => {
    try {
      setEndStatus({ state: "pending", text: "Подтвердите завершение опроса в MetaMask…" });
      const hash = await writeContractAsync({ functionName: "endPoll" });
      if (!hash) throw new Error(NOT_SENT);
      setEndStatus({ state: "success", text: "Опрос завершён, приём голосов остановлен.", hash });
      refresh();
    } catch (error) {
      setEndStatus({ state: "error", text: describeError(error) });
    }
  };

  return (
    <div className="flex flex-col items-center grow pt-10 px-4">
      <div className="w-full max-w-3xl">
        <PollBoard question={question} ended={ended} totalVotes={totalVotes} />

        {!connectedAddress ? (
          <section className="card bg-base-100 shadow-xl mb-6">
            <div className="card-body items-center text-center">
              <h2 className="card-title text-xl">Подключите кошелёк</h2>
              <p>Чтобы проголосовать, подключите MetaMask: голос — это транзакция, которую подписывает ваш кошелёк.</p>
              <div className="mt-2">
                <RainbowKitCustomConnectButton />
              </div>
            </div>
          </section>
        ) : (
          <form onSubmit={submitVote} className="card bg-base-100 shadow-xl mb-6">
            <div className="card-body">
              <div className="flex justify-between items-center flex-wrap gap-2">
                <h2 className="card-title text-xl">Ваш голос</h2>
                <div className="flex items-center gap-2 text-sm">
                  <span className="opacity-70">Адрес:</span>
                  <Address address={connectedAddress} disableAddressLink />
                </div>
              </div>

              <ul className="flex flex-col gap-3">
                {results?.map((variant, id) => (
                  <li key={id}>
                    <label
                      className={`flex items-center gap-3 rounded-2xl border border-base-300 p-3 transition-colors ${
                        selected === id ? "border-primary bg-base-200" : "hover:bg-base-200"
                      } ${votingLocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                    >
                      <input
                        type="radio"
                        name="variant"
                        className="radio radio-primary"
                        checked={selected === id}
                        disabled={votingLocked || isMining}
                        onChange={() => setSelected(id)}
                      />
                      <span className="flex-1">{variant.name}</span>
                      <span className="text-sm opacity-70 whitespace-nowrap">
                        {variant.votes} · {variant.percent}%
                      </span>
                    </label>
                  </li>
                ))}
              </ul>

              {hasVoted && myChoice !== undefined && results && (
                <p className="font-medium text-success">
                  Вы уже проголосовали за «{results[Number(myChoice)].name}». Повторный голос с этого адреса не
                  принимается.
                </p>
              )}
              {ended && !hasVoted && <p className="font-medium">Опрос завершён — голоса больше не принимаются.</p>}

              <button type="submit" className="btn btn-primary btn-wide" disabled={!canVote}>
                {isMining ? <span className="loading loading-spinner" /> : <span>🗳️</span>}
                {isMining ? "Транзакция в работе…" : "Отправить голос"}
              </button>
              <p className="text-xs opacity-60 m-0">
                Один адрес — один голос. Правило проверяет смарт-контракт, поэтому его нельзя обойти через интерфейс.
              </p>
            </div>
          </form>
        )}

        <TxNotice status={voteStatus} />

        {isChairperson && (
          <section className="card bg-base-100 shadow-xl mb-6">
            <div className="card-body">
              <h2 className="card-title text-xl">Панель организатора</h2>
              <p>
                Ваш адрес назначен создателем опроса при деплое, поэтому только вы можете досрочно завершить
                голосование.
              </p>
              {ended ? (
                <p className="font-medium">Опрос завершён — приём голосов остановлен.</p>
              ) : (
                <button type="button" className="btn btn-secondary" disabled={isMining} onClick={endPoll}>
                  Завершить опрос
                </button>
              )}
            </div>
          </section>
        )}

        <TxNotice status={endStatus} />
      </div>
    </div>
  );
};

export default VotePage;
