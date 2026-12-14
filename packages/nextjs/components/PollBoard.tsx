type PollBoardProps = {
  question?: string;
  ended?: boolean;
  totalVotes?: number;
};

export const PollBoard = ({ question, ended, totalVotes }: PollBoardProps) => (
  <div className="text-center mb-8">
    <p className="m-0 text-sm uppercase tracking-widest opacity-60">Опрос на блокчейне</p>
    <h1 className="text-2xl md:text-3xl font-bold leading-tight mt-2 mb-4">
      {question ?? <span className="loading loading-dots loading-md" />}
    </h1>
    <div className="flex flex-wrap justify-center items-center gap-3 text-sm">
      <span className={`badge badge-lg ${ended ? "badge-neutral" : "badge-success"}`}>
        {ended ? "Опрос завершён" : "Голосование идёт"}
      </span>
      <span className="opacity-80">
        Голосов: <b>{totalVotes ?? "--"}</b>
      </span>
    </div>
  </div>
);
