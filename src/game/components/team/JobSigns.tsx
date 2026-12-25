import { ClipboardList } from "lucide-react";
import { activeChapter } from "../../chapters";
import { useGame } from "../../store";
import { locationOf, openJobs, TALK_DP, talks, type TeamJob } from "../../team";
import { useUi } from "../../ui";
import { Portrait } from "../Portrait";
import { useTeam } from "./use-team";
import { nameOf } from "./words";
import "./dispatch.css";

const openJob = (id: string) => useUi.getState().open("job", id);

/** A clipboard while nobody goes, the face of whoever does. */
function Sign({ job }: { job: TeamJob }) {
  const { pack } = useTeam()!;
  return job.who ? (
    <span className="job-face" aria-hidden>
      <Portrait portrait={pack.people[job.who]!.portrait} size={36} />
    </span>
  ) : (
    <span className="scene-mark" data-kind="job" aria-hidden>
      <ClipboardList className="size-5" />
    </span>
  );
}

const useOpenJobs = () => {
  const at = useTeam();
  const block = useGame((s) => s.block);
  return at ? openJobs(at.pack, at.team, block) : [];
};

/** What the sign says to somebody who cannot see it. */
const useLabel = () => {
  const at = useTeam();
  return (job: TeamJob) =>
    `Job: ${job.title}, ${at!.pack.places[job.place]!.name}. ${
      job.who ? `${nameOf(at!.pack, job.who)} goes` : "Nobody goes yet"
    }`;
};

/** The jobs of the day on the map. Places that are not open to a visit get a name of their own. */
export function JobsOnMap({ spots }: { spots: Record<string, { x: number; y: number }> }) {
  const at = useTeam();
  const jobs = useOpenJobs();
  const label = useLabel();
  if (!at) return null;
  const places = new Map<string, TeamJob[]>();
  for (const job of jobs) {
    const key = locationOf(job.place) ?? `outside:${job.place}`;
    places.set(key, [...(places.get(key) ?? []), job]);
  }
  return [...places].map(([key, here]) => {
    const visit = spots[key];
    const place = at.pack.places[here[0]!.place]!;
    const { x, y } = visit ?? place;
    return (
      <div
        key={key}
        className="map-jobs"
        data-under={!!visit}
        style={{ left: `${x}%`, top: `${y}%` }}
      >
        <span className="map-jobs-row">
          {here.map((job) => (
            <button
              key={job.id}
              type="button"
              className="scene-mark-button"
              aria-label={label(job)}
              title={job.title}
              onClick={() => openJob(job.id)}
            >
              <Sign job={job} />
            </button>
          ))}
        </span>
        {!visit && (
          <span className="map-label" aria-hidden>
            {place.name}
          </span>
        )}
      </div>
    );
  });
}

/** Notes on the wall of a room: the jobs here, and who waits in the evening. */
export function RoomNotes() {
  const at = useTeam();
  const { location, block, eveningTalk } = useGame();
  const jobs = useOpenJobs();
  const label = useLabel();
  if (!at) return null;
  const atOffice = location === activeChapter().manifest.officeLocation;
  const here = jobs.filter((job) => locationOf(job.place) === location);
  const evening = atOffice ? talks(at.pack, at.team, block) : [];
  if (!here.length && !evening.length) return null;
  return (
    <div className="room-notes">
      {here.map((job) => (
        <button
          key={job.id}
          type="button"
          className="room-note"
          aria-label={label(job)}
          onClick={() => openJob(job.id)}
        >
          <Sign job={job} />
          {job.title}
        </button>
      ))}
      {evening.map((talk) => (
        <button
          key={talk.who}
          type="button"
          className="room-note"
          title={talk.wants}
          onClick={() => eveningTalk(talk.index)}
        >
          <span className="job-face" aria-hidden>
            <Portrait portrait={at.pack.people[talk.who]!.portrait} size={36} />
          </span>
          Talk to {nameOf(at.pack, talk.who)} tonight · {TALK_DP} DP
        </button>
      ))}
    </div>
  );
}
