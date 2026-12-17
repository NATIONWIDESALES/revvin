import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useAccount, useCatalog, useOrders, useOwnProjects, useProjects, useRepo } from "../data/hooks";
import { isActive, STATUS_LABEL } from "../data/orders";
import { jobFromProject } from "../data/pro";
import type { Order, Photo as PhotoData, Project } from "../data/types";
import { validateJob } from "../data/validation";
import { formatMonth } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, EmptyState, Photo, SampleBadge, Tag } from "../ui";
import { Loading } from "../pages/NotFound";

export default function Projects() {
  usePageTitle("Projects");
  const repo = useRepo();
  const catalog = useCatalog();
  const { data: projects } = useOwnProjects();
  const { data: orders } = useOrders();
  const [problem, setProblem] = useState("");
  const show = useMutation({
    mutationFn: ({ id, visibility }: { id: string; visibility: "page" | "draft" }) => repo.setProjectVisibility(id, visibility),
    onMutate: () => setProblem(""),
    onError: (e) => setProblem(e instanceof Error ? e.message : "That could not be changed."),
  });
  if (!catalog || !projects || !orders) return <Loading />;
  const known = { services: catalog.services.map((s) => s.slug), cities: catalog.cities.map((c) => c.slug) };
  const latest = (p: Project): Order | undefined => orders.find((o) => !o.sample && o.projectId === p.id);

  return (
    <div className="r2-pro-page">
      <header className="r2-pro-head">
        <div><h1 className="r2-h2">Projects</h1><p className="r2-muted">Finished jobs. Put one on your free page, or boost it as an ad.</p></div>
        <Button asChild><Link to={paths.proNewJob()}>Add a job</Link></Button>
      </header>
      {problem && <p className="r2-notice r2-notice-error" role="alert">{problem}</p>}
      {projects.length === 0
        ? <EmptyState title="No jobs yet">Add a job you finished recently. It takes a few photos and a few facts.</EmptyState>
        : (
          <ul className="r2-list">
            {projects.map((p) => {
              const order = latest(p);
              const complete = Object.keys(validateJob(jobFromProject(p), known)).length === 0;
              const running = order && isActive(order.status);
              return (
                <li key={p.id} className="r2-item">
                  <Photo src={p.hero?.src ?? ""} alt="" ratio="4/3" sample={!p.hero?.own} className="r2-item-photo" />
                  <div className="r2-item-body">
                    <div className="r2-tags">
                      <Tag tone={p.visibility === "page" ? "verified" : undefined}>{p.visibility === "page" ? "On my page" : "Draft"}</Tag>
                      {p.origin === "jobdrop" && <Tag>From JobDrop</Tag>}
                      {!complete && <Tag tone="featured">Needs details</Tag>}
                      {order && order.status !== "draft" && <Tag tone={running ? "featured" : undefined}>Boost: {STATUS_LABEL[order.status].toLowerCase()}</Tag>}
                    </div>
                    <h2 className="r2-item-title">{p.title || "Untitled job"}</h2>
                    <p className="r2-small r2-muted">{catalog.service(p.serviceSlug)?.name}, {catalog.cityLabel(p.citySlug)}. Added {formatMonth(p.completed)}.</p>
                    <div className="r2-item-actions">
                      {running
                        ? <Button asChild size="sm"><Link to={paths.proCampaign(order.id)}>See the Boost</Link></Button>
                        : complete
                          ? <Button asChild size="sm"><Link to={paths.proBoost(p.id)}>Boost this job</Link></Button>
                          : <Button asChild size="sm"><Link to={paths.proJob(p.id)}>Finish the details</Link></Button>}
                      {(running || complete) && <Link className="r2-link" to={paths.proJob(p.id)}>Edit</Link>}
                      {p.visibility === "page"
                        ? <><Link className="r2-link" to={paths.project(p.slug)}>View page</Link><Link className="r2-link" to={paths.proSign(p.id)}>Job-site sign</Link></>
                        : complete && <button type="button" className="r2-link r2-linkbtn" disabled={show.isPending} onClick={() => show.mutate({ id: p.id, visibility: "page" })}>Show on my page</button>}
                      {p.visibility === "page" && !running && <button type="button" className="r2-link r2-linkbtn" disabled={show.isPending} onClick={() => show.mutate({ id: p.id, visibility: "draft" })}>Take off my page</button>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      <JobDrop />
    </div>
  );
}

interface Message { from: "you" | "revvin"; text?: string; photos?: PhotoData[]; draft?: Project }

/** A walk-through of adding a job by text message. Nothing is texted: the thread is played out on this screen. */
function JobDrop() {
  const repo = useRepo();
  const { data: account } = useAccount();
  const catalog = useCatalog();
  const trade = account?.contractor.tradeSlugs[0];
  const { data: samples } = useProjects({ trade, sort: "recent" }, Boolean(trade));
  const [thread, setThread] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const source = (samples ?? []).find((p) => p.sample);
  const photos = source ? [source.hero, ...source.details].slice(0, 3) : [];
  const city = account && catalog ? catalog.city(account.contractor.citySlugs[0])?.name ?? "" : "";
  const suggestion = source && catalog ? `${catalog.service(source.serviceSlug)?.singular ?? "job"} in ${city}, ${source.size ?? "about 400 sq ft"}, ${source.durationDays} days` : "";
  const sent = thread.length > 0;
  const done = thread.some((m) => m.draft);

  const draft = useMutation({
    mutationFn: (line: string) => repo.createJobDropDraft(line, photos),
    onSuccess: (project, line) => {
      setThread((t) => [...t, { from: "you", text: line }, { from: "revvin", text: `Drafted: "${project.title}". Check the details and add what is missing before it goes anywhere.`, draft: project }]);
      setText("");
    },
    onError: (e) => setProblem(e instanceof Error ? e.message : "That could not be drafted."),
  });
  const send = (event: FormEvent) => {
    event.preventDefault();
    setProblem("");
    if (draft.isPending || done) return;
    if (text.trim().length < 6) return setProblem("Say what the job was and where.");
    draft.mutate(text.trim());
  };

  if (!account) return null;
  return (
    <section className="r2-panel" aria-labelledby="r2-jobdrop">
      <p className="r2-kicker r2-kicker-clay">JobDrop</p>
      <h2 className="r2-h3" id="r2-jobdrop">Text your job photos to your REVVIN number</h2>
      <p className="r2-muted">Still on site? Text the photos and one line about the job. REVVIN drafts the project for you to check later.</p>
      <p className="r2-jobdrop-number">{account.jobDropNumber} <SampleBadge>Sample number</SampleBadge></p>
      <p className="r2-notice">This number is not real and nothing can be texted to it. Play the thread out here to see what happens.</p>

      <div className="r2-thread" role="log" aria-label="Simulated text thread" aria-live="polite">
        {!sent && <p className="r2-small r2-muted">No messages yet.</p>}
        {thread.map((m, i) => (
          <div key={i} className="r2-msg" data-from={m.from}>
            <p className="r2-sr">{m.from === "you" ? "You" : "REVVIN"}:</p>
            {m.photos && <div className="r2-msg-photos">{m.photos.map((p) => <Photo key={p.src} src={p.src} alt={p.alt} ratio="1/1" />)}</div>}
            {m.text && <p>{m.text}</p>}
            {m.draft && <Link className="r2-link" to={paths.proJob(m.draft.id)}>Open the draft</Link>}
          </div>
        ))}
      </div>
      {problem && <p className="r2-error" role="alert">{problem}</p>}
      {!sent && <Button variant="secondary" disabled={!photos.length} onClick={() => setThread([{ from: "you", photos }, { from: "revvin", text: `Got ${photos.length} photos. What was the job, and where? Add the size and days if you know them.` }])}>Send {photos.length || 3} sample photos</Button>}
      {sent && !done && (
        <form className="r2-thread-form" onSubmit={send}>
          <label className="r2-sr" htmlFor="r2-jobdrop-text">Your reply</label>
          <input id="r2-jobdrop-text" className="r2-control" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Paver patio in Maple Ridge, 420 sq ft, 4 days" />
          <Button type="submit" disabled={draft.isPending}>Send</Button>
          {suggestion && <button type="button" className="r2-link r2-linkbtn" onClick={() => setText(suggestion.charAt(0).toUpperCase() + suggestion.slice(1))}>Fill in a sample reply</button>}
        </form>
      )}
      {done && <Button variant="quiet" onClick={() => setThread([])}>Start another thread</Button>}
    </section>
  );
}
