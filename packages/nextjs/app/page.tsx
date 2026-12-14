"use client";

import Link from "next/link";
import { Address } from "@scaffold-ui/components";
import type { NextPage } from "next";
import { PollBoard } from "~~/components/PollBoard";
import { useDeployedContractInfo, useScaffoldEventHistory } from "~~/hooks/scaffold-eth";
import { usePollData } from "~~/hooks/usePollData";

const formatTime = (timestamp: bigint) =>
  new Date(Number(timestamp) * 1000).toLocaleString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

type VoteEvent = {
  args: { voter: `0x${string}`; variantId: number };
  blockNumber: bigint;
  blockData?: { timestamp: bigint } | null;
  transactionHash: `0x${string}`;
  logIndex: number;
};

const Results: NextPage = () => {
  const { question, ended, results, totalVotes } = usePollData();
  const { data: deployedContract } = useDeployedContractInfo({ contractName: "SingleChoicePoll" });

  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const { data: history, isLoading: votesLoading } = useScaffoldEventHistory({
    contractName: "SingleChoicePoll",
    eventName: "Voted",
    fromBlock: 0n,
    blockData: true,
    watch: true,
  });
  const votes = history as VoteEvent[] | undefined;

  return (
    <div className="flex flex-col items-center grow pt-10 px-4">
      <div className="w-full max-w-3xl">
        <PollBoard question={question} ended={ended} totalVotes={totalVotes} />

        <section className="card bg-base-100 shadow-xl mb-6">
          <div className="card-body">
            <h2 className="card-title text-xl">Результаты</h2>
            {results === undefined ? (
              <span className="loading loading-dots loading-md" />
            ) : (
              <ul className="flex flex-col gap-4">
                {results.map((variant, id) => (
                  <li key={id}>
                    <div className="flex justify-between items-baseline gap-4 mb-1">
                      <span className="font-medium">
                        <span className="badge badge-secondary badge-sm mr-2">{id + 1}</span>
                        {variant.name}
                      </span>
                      <span className="text-sm opacity-70 whitespace-nowrap">
                        {variant.votes} ({variant.percent}%)
                      </span>
                    </div>
                    <progress className="progress progress-primary h-3" value={variant.percent} max="100" />
                  </li>
                ))}
              </ul>
            )}
            {totalVotes === 0 && <p className="opacity-70 mt-2">Пока никто не проголосовал.</p>}
          </div>
        </section>

        <div className="flex justify-center mb-10">
          {ended ? (
            <span className="btn btn-disabled btn-wide">Опрос завершён, голоса не принимаются</span>
          ) : (
            <Link href="/vote" passHref className="btn btn-primary btn-wide">
              🗳️ Проголосовать
            </Link>
          )}
        </div>

        <section className="card bg-base-100 shadow-xl mb-6">
          <div className="card-body">
            <h2 className="card-title text-xl">Журнал голосов</h2>
            <p className="text-sm opacity-70 m-0">
              Записи читаются из события Voted контракта и появляются в реальном времени.
            </p>
            {votesLoading && <span className="loading loading-dots loading-md" />}
            {votes && votes.length === 0 && <p className="opacity-70">Событий пока нет.</p>}
            <ul className="mt-2">
              {votes?.map(event => (
                <li
                  key={`${event.transactionHash}-${event.logIndex}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 border-b border-base-300 last:border-b-0 text-sm"
                >
                  <Address address={event.args.voter} disableAddressLink />
                  <span>
                    проголосовал за «{results?.[event.args.variantId]?.name ?? `вариант ${event.args.variantId + 1}`}»
                  </span>
                  {event.blockData && (
                    <span className="opacity-60 ml-auto">
                      блок {Number(event.blockNumber)}, {formatTime(event.blockData.timestamp)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="text-center text-sm opacity-70 mt-2 mb-10">
          Данные читаются напрямую из смарт-контракта{" "}
          {deployedContract && <Address address={deployedContract.address} disableAddressLink />} — это бесплатный вызов
          read-функции, кошелёк не требуется.
        </div>
      </div>
    </div>
  );
};

export default Results;
