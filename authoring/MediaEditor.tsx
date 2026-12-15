import {SlideBrowser} from "./SlideBrowser";
import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { FileImage, FileStack, Trash2, Upload } from "lucide-react";
import type { CourseAsset, Slide, TrainingPackage } from "../src/package-model";
import { refreshLinks, removalImpact } from "./links";
import { importSlideImages, importSlidePdf, importStageVisual, type ImportedSlides } from "./media";

type Props = {
  entry: TrainingPackage;
  setEntry: Dispatch<SetStateAction<TrainingPackage>>;
  setMessage: (message: string) => void;
};

function Field({ label, value, onChange, hint }: { label: string; value: string; onChange: (value: string) => void; hint?: string }) {
  return <label className="field"><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} />{hint && <small>{hint}</small>}</label>;
}

function Area({ label, value, onChange, rows = 3, hint }: { label: string; value: string; onChange: (value: string) => void; rows?: number; hint?: string }) {
  return <label className="field field-wide"><span>{label}</span><textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />{hint && <small>{hint}</small>}</label>;
}

function updateAt<T>(items: T[], index: number, next: T): T[] {
  const result = [...items];
  result[index] = next;
  return result;
}

function withSlideRanges(entry: TrainingPackage, slides: Slide[], assets: CourseAsset[]): TrainingPackage {
  return refreshLinks({ ...entry, content: { ...entry.content, slides, slideCount: slides.length, assets } });
}

function megabytes(assets: CourseAsset[]): string {
  return (assets.reduce((sum, asset) => sum + asset.dataUrl.length, 0) / 1024 / 1024).toFixed(1);
}

function sourceIsRegistered(source: TrainingPackage["content"]["sources"][number]): boolean {
  return Boolean(source.id.trim() && source.title.trim() && source.publisher.trim() && source.note.trim());
}

function sourceLabel(source: TrainingPackage["content"]["sources"][number]): string {
  if (!sourceIsRegistered(source)) return `${source.title || source.id || "Source"} — incomplete`;
  return source.checked?.trim() ? source.title : `${source.title} — review date pending`;
}

export function MediaEditor({ entry, setEntry, setMessage }: Props) {
  const pdfRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const operation = useRef(0);
  // Esc, Cancel and leaving this editor invalidate pending work. Never merge
  // an old upload into a different draft, even if it has the same section ids.
  useLayoutEffect(() => () => { operation.current += 1; }, []);
  useLayoutEffect(() => {
    if (busy && !dialog.current?.open) dialog.current?.showModal();
    if (!busy) dialog.current?.close();
  }, [busy]);
  function cancelImport() {
    operation.current += 1;
    setBusy("");
    setMessage("Media import cancelled. No files were added.");
  }
  const reportProgress = (token: number) => (message: string) => {
    if (token !== operation.current) throw new Error("Import cancelled");
    setBusy(message);
  };
  const [deckStage, setDeckStage] = useState(entry.content.modules[0]?.id ?? "");
  const [deckSource, setDeckSource] = useState(entry.content.sources.find(sourceIsRegistered)?.id ?? "");
  const [visibleSlideCount, setVisibleSlideCount] = useState(20);
  const [slideTarget,openSlide] = useState<number|null>(null);
  // Focus only after React has committed the requested page of slides.
  useLayoutEffect(()=>{
    if(slideTarget===null)return;
    const el=document.getElementById("slide-editor-"+slideTarget) as HTMLDetailsElement|null;
    if(el){
      el.open=true;
      el.querySelector("summary")?.focus({preventScroll:true});
      el.scrollIntoView({block:"center"});
    }
    openSlide(null);
  },[slideTarget]);
  const assets = entry.content.assets ?? [];

  useEffect(() => {
    if (deckSource && !entry.content.sources.some((source) => source.id === deckSource)) setDeckSource("");
  }, [deckSource, entry.content.sources]);

  const mergeDeck = (imported: ImportedSlides) => {
    setEntry((current) => {
      const importedAssets = imported.assets.map((asset) => ({ ...asset, sourceId: deckSource || undefined }));
      return withSlideRanges(current, [...current.content.slides, ...imported.slides], [...(current.content.assets ?? []), ...importedAssets]);
    });
  };

  const importPdf = async (file: File | undefined) => {
    if (!file || !deckStage) return;
    const token = ++operation.current;
    try {
      setBusy("Opening PDF…");
      const start = Math.max(0, ...entry.content.slides.map((slide) => slide.n)) + 1;
      const imported = await importSlidePdf(file, deckStage, start, reportProgress(token));
      if (token !== operation.current) return;
      mergeDeck(imported);
      setMessage(`Imported ${file.name}. Review slide titles, extracted text, course-section assignments and image descriptions.`);
    } catch (error) {
      if (token === operation.current) setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      if (token === operation.current) setBusy("");
    }
  };

  const importImages = async (files: File[]) => {
    if (!files.length || !deckStage) return;
    const token = ++operation.current;
    try {
      setBusy("Opening slide images…");
      const start = Math.max(0, ...entry.content.slides.map((slide) => slide.n)) + 1;
      const imported = await importSlideImages(files, deckStage, start, reportProgress(token));
      if (token !== operation.current) return;
      mergeDeck(imported);
      setMessage(`Imported ${files.length} slide image${files.length === 1 ? "" : "s"}. Review their order, titles, course-section assignments and image descriptions.`);
    } catch (error) {
      if (token === operation.current) setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      if (token === operation.current) setBusy("");
    }
  };

  const updateAsset = (assetId: string, next: (asset: CourseAsset) => CourseAsset) => {
    setEntry((current) => ({ ...current, content: { ...current.content, assets: (current.content.assets ?? []).map((asset) => asset.id === assetId ? next(asset) : asset) } }));
  };

  const removeSlide = (index: number) => {
    const slide = entry.content.slides[index];
    const impact = removalImpact(entry, [slide.n]);
    if (!window.confirm("Remove slide " + slide.n + " from the deck?" + impact.warning)) return;
    setEntry(() => {
      const current = impact.entry;
      const slides = current.content.slides.filter((_, candidate) => candidate !== index);
      const assets = (current.content.assets ?? []).filter((asset) => asset.id !== slide.assetId);
      return withSlideRanges(current, slides, assets);
    });
  };

  const clearDeck = () => {
    const impact = removalImpact(entry, entry.content.slides.map(s => s.n));
    if (!window.confirm("Remove the complete source deck? Section visuals will remain." + impact.warning)) return;
    setEntry(() => {
      const current = impact.entry;
      const slideAssetIds = new Set(current.content.slides.map((slide) => slide.assetId).filter(Boolean));
      return withSlideRanges(current, [], (current.content.assets ?? []).filter((asset) => !slideAssetIds.has(asset.id)));
    });
  };

  const uploadVisual = async (file: File | undefined, stageId: string) => {
    if (!file) return;
    const token = ++operation.current;
    try {
      setBusy(`Preparing ${file.name}…`);
      const asset = await importStageVisual(file, stageId);
      if (token !== operation.current) return;
      setEntry((current) => {
        const module = current.content.modules.find((candidate) => candidate.id === stageId);
        const previous = module?.visualAssetId;
        return {
          ...current,
          content: {
            ...current.content,
            assets: [...(current.content.assets ?? []).filter((candidate) => candidate.id !== previous), asset],
            modules: current.content.modules.map((candidate) => candidate.id === stageId ? { ...candidate, visualAssetId: asset.id } : candidate),
          },
        };
      });
      setMessage("Image added. Write an accurate text alternative before release.");
    } catch (error) {
      if (token === operation.current) setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      if (token === operation.current) setBusy("");
    }
  };

  return (
    <div className="workspace-stack media-page">
      <div className="page-heading"><span className="eyebrow">6 · Media and source deck</span><h1>Bring the source material and section visuals with the course</h1><p>Imported files are resized, embedded in the draft and carried into every learner export. Nothing is uploaded. PDF pages become slide images; PowerPoint files should first be saved as PDF or exported as images.</p></div>
      <section className="step-connection" aria-label="How this step connects"><span className="connection-symbol" aria-hidden="true">↔</span><div><strong>How this step connects</strong><p>Register sources and course sections first. Imported slides are assigned to both; lesson and field-guide citations then use the slide numbers to open the correct embedded pages for learners.</p></div></section>
      <dialog ref={dialog} className="media-dialog" aria-label="Importing media" onCancel={cancelImport}>
        <p className="media-progress" role="status"><span className="progress-spinner" />{busy}</p>
        <button className="secondary" type="button" onClick={cancelImport}>Cancel import</button>
      </dialog>

      <section id="media-slides" className="editor-card">
        <header className="card-header"><div><span className="eyebrow">Complete source deck</span><h2>Slides learners can open from citations</h2><p>Choose the initial course section and source before import. You can reassign individual slides afterwards.</p></div>{entry.content.slides.length > 0 && <button type="button" className="text-danger" onClick={clearDeck}><Trash2 size={16} />Remove complete deck</button>}</header>
        <ol className="connection-steps" aria-label="Connect a source deck to course teaching">
          <li><strong>Register</strong><span>Complete the source in Course setup.</span></li>
          <li><strong>Import</strong><span>Choose an initial course section and source, then add the PDF or images.</span></li>
          <li><strong>Review</strong><span>Check every slide title, course section, extracted text and image description.</span></li>
          <li><strong>Cite</strong><span>In Teach or Field guide, select the source and choose the imported slides by title.</span></li>
        </ol>
        <div className="form-grid media-import-settings">
          <label className="field"><span>Initial course section</span><select value={deckStage} onChange={(event) => setDeckStage(event.target.value)}>{entry.content.modules.map((module) => <option key={module.id} value={module.id}>{module.number}. {module.title || module.id}</option>)}</select><small>Used for all imported pages until you reassign them below.</small></label>
          <label className="field"><span>Deck source</span><select value={deckSource} onChange={(event) => setDeckSource(event.target.value)}><option value="">No registered source</option>{entry.content.sources.map((source) => <option key={source.id} value={source.id}>{sourceLabel(source)}</option>)}</select><small>Connects the imported images to the source register. Incomplete sources are never selected automatically.</small></label>
        </div>
        <div className="media-import-actions">
          <input ref={pdfRef} className="visually-hidden" type="file" accept="application/pdf,.pdf" aria-label="Import a PDF source deck" tabIndex={-1} onChange={event => { void importPdf(event.target.files?.[0]); event.target.value = ""; }} />
          <button type="button" className="primary" disabled={Boolean(busy) || !deckStage} onClick={() => pdfRef.current?.click()}><FileStack size={18} />Import PDF deck</button>
          <input ref={imagesRef} className="visually-hidden" type="file" multiple accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" aria-label="Import source deck slide images" tabIndex={-1} onChange={event => { void importImages(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
          <button type="button" className="secondary" disabled={Boolean(busy) || !deckStage} onClick={() => imagesRef.current?.click()}><FileImage size={18} />Import slide images</button>
          <p>Maximum 50 MB per source file and 150 PDF pages. PNG, JPEG and WebP are accepted; SVG is deliberately excluded.</p>
        </div>
        {entry.content.slides.length>0 && <SlideBrowser key={entry.content.slides.length} entry={entry} change={slides=>setEntry(current=>withSlideRanges(current,slides,current.content.assets??[]))} open={index=>{
          setVisibleSlideCount(n=>Math.max(n,index+1));
          openSlide(index);
        }}/>}
        <div className="asset-summary"><strong>{entry.content.slides.length}</strong><span>slides</span><strong>{megabytes(assets)}</strong><span>MB embedded media</span></div>
        {entry.content.slides.length > 20 && <div className="slide-render-status" role="status"><span>Showing {Math.min(visibleSlideCount, entry.content.slides.length)} of {entry.content.slides.length} slides</span><small>Slides are revealed in batches to keep large decks responsive.</small></div>}
        <div className="slide-editor-list">{entry.content.slides.length === 0 && <p className="empty-copy">No source deck is included. This is valid for a course that does not need one.</p>}{entry.content.slides.slice(0, visibleSlideCount).map((slide, index) => {
          const asset = assets.find((candidate) => candidate.id === slide.assetId);
          return <details id={"slide-editor-"+index} className="slide-editor" key={`${slide.n}-${slide.assetId ?? index}`}><summary>{asset && <img src={asset.dataUrl} alt="" />}<span>Slide {slide.n}</span><strong>{slide.title || "Untitled slide"}</strong></summary><div className="slide-editor-body">{asset && <img className="slide-preview" src={asset.dataUrl} alt={asset.alt} />}<div className="form-grid"><Field label="Slide title" value={slide.title} onChange={(value) => setEntry((current) => ({ ...current, content: { ...current.content, slides: updateAt(current.content.slides, index, { ...slide, title: value }) } }))} /><label className="field"><span>Course section</span><select value={slide.stage} onChange={(event) => setEntry((current) => withSlideRanges(current, updateAt(current.content.slides, index, { ...slide, stage: event.target.value }), current.content.assets ?? []))}>{entry.content.modules.map((module) => <option key={module.id} value={module.id}>{module.number}. {module.title || module.id}</option>)}</select></label>{asset && <Field label="Image description" value={asset.alt} hint="Describe the information, not merely ‘slide image’." onChange={(value) => updateAsset(asset.id, (current) => ({ ...current, alt: value }))} />}</div><Area label="Searchable slide text" value={slide.text} onChange={(value) => setEntry((current) => ({ ...current, content: { ...current.content, slides: updateAt(current.content.slides, index, { ...slide, text: value }) } }))} rows={5} hint="PDF import extracts this automatically. Correct it if needed." /><button type="button" className="text-danger" onClick={() => removeSlide(index)}><Trash2 size={16} />Remove slide</button></div></details>;
        })}</div>
        {visibleSlideCount < entry.content.slides.length && <button type="button" className="secondary load-more-slides" onClick={() => setVisibleSlideCount((current) => Math.min(current + 20, entry.content.slides.length))}>Show next {Math.min(20, entry.content.slides.length - visibleSlideCount)} slides</button>}
      </section>

      <section id="media-assets" className="editor-card">
        <header className="card-header"><div><span className="eyebrow">Section visuals</span><h2>One useful image or illustration per course section</h2><p>These replace the generic section illustration in the learner course. Add an image only when it helps explain or orient the learner.</p></div></header>
        <div className="visual-editor-list">{entry.content.modules.map((module) => {
          const asset = assets.find((candidate) => candidate.id === module.visualAssetId);
          const visualAction = asset ? "Replace" : "Add";
          return <article className="visual-editor" key={module.id}><header><span>{module.number}</span><div><strong>{module.title || module.id}</strong><small>{asset ? asset.fileName : module.illustration === "none" ? "No illustration" : module.illustration?.includes(":") ? "Original template diagram" : "Default course diagram"}</small></div></header>{!asset && <label className="field"><span>Section {module.number} illustration</span><select value={module.illustration ?? "generic"} onChange={(event) => {
            const illustration = event.target.value;
            setEntry(current => ({ ...current, content: { ...current.content, modules: current.content.modules.map(m => m.id === module.id ? { ...m, illustration } : m) } }));
          }}>
            {module.templateIllustration && <option value={module.templateIllustration}>Original template diagram</option>}
            <option value="generic">Learning path diagram</option><option value="none">No illustration</option>
          </select></label>}{asset && <img src={asset.dataUrl} alt={asset.alt} />}<label className="secondary upload-label"><Upload size={16} /><span>{visualAction} image</span><input className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" aria-label={`${visualAction} image for Section ${module.number}: ${module.title || module.id}`} onChange={event => { void uploadVisual(event.target.files?.[0], module.id); event.target.value = ""; }} /></label>{asset && <><Field label="Image description" value={asset.alt} hint="Required for learners who cannot see the image." onChange={(value) => updateAsset(asset.id, (current) => ({ ...current, alt: value }))} /><Field label="Caption (optional)" value={asset.caption ?? ""} onChange={(value) => updateAsset(asset.id, (current) => ({ ...current, caption: value || undefined }))} /><label className="field"><span>Image source (optional)</span><select value={asset.sourceId ?? ""} onChange={(event) => updateAsset(asset.id, (current) => ({ ...current, sourceId: event.target.value || undefined }))}><option value="">No registered source</option>{entry.content.sources.map((source) => <option key={source.id} value={source.id}>{sourceLabel(source)}</option>)}</select></label><button type="button" className="text-danger" onClick={() => setEntry((current) => ({ ...current, content: { ...current.content, assets: (current.content.assets ?? []).filter((candidate) => candidate.id !== asset.id), modules: current.content.modules.map((candidate) => candidate.id === module.id ? { ...candidate, visualAssetId: undefined } : candidate) } }))}><Trash2 size={16} />Remove image</button></>}</article>;
        })}</div>
      </section>
    </div>
  );
}
