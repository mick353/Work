import type {Module, Question, TrainingPackage} from "../src/package-model";
import {addStage, createStarterPackage, slugify} from "./draft";
import {refreshLinks} from "./links";
import {checkEditable} from "./check-draft";
import {workshopQualityProfile} from "../src/course-quality-profiles";

export const plans=[
  {name:"Short awareness",hint:"Recognise one issue and choose the right response. Four checks and one decision per section.",steps:["Recognise and respond"]},
  {name:"Standard training",hint:"Explain the idea and apply it. Four checks and two decisions per section.",steps:["The essentials","Applying the idea"]},
  {name:"Practical skills",hint:"Demonstrate the work, practise it and check the result.",steps:["Watch a worked example","Practise the task","Check your work"]},
  {name:"Policy and procedure",hint:"Identify the governing rule, handle exceptions and record a decision.",steps:["When the rule applies","Follow the procedure","Exceptions and escalation"]},
  {name:"Advanced professional development",hint:"Analyse evidence, exercise judgement and prepare a workplace response.",steps:["Interpret the evidence","Weigh alternatives","Defend a decision","Transfer to work"]},
];

export function guidedCourse(plan:number,title:string,id:string){
  const template=plans[plan];
  let course=createStarterPackage();
  for(let i=1;i<template.steps.length;i++) course=addStage(course);
  course.manifest.title=title.trim();
  course.manifest.id=(slugify(title).slice(0,44)||"course")+"-"+id.slice(-8);
  if(!plan) {
    course.manifest.format="awareness";
    course.qualityProfile=workshopQualityProfile(1,true);
  }
  course.content.modules.forEach((m,i)=>{
    m.title=template.steps[i];
    m.sections[0].heading=["What to recognise","The principle","How it works","The requirement","Evidence and constraints"][plan];
    m.sections[1].heading=["What to do next","A workplace example","Try it yourself","A decision in context","Test your reasoning"][plan];
    m.assignment.title=template.steps[i]+" · workplace task";
    if(!plan) m.scenarios=m.scenarios.slice(0,1);
  });
  return course;
}

export function moved<T>(items:T[],i:number,to:number) {
  if(i<0 || to<0 || i>=items.length || to>=items.length) return items;
  const next=items.slice();
  next.splice(to,0,...next.splice(i,1));
  return next;
}
export const uniqueKey=(prefix:string)=>prefix+"-"+crypto.randomUUID();
export function copyQuestion<T extends Question>(q:T,moduleId=q.moduleId):T {
  return {...structuredClone(q),moduleId,id:uniqueKey("question")};
}

export function reuse(target:TrainingPackage, source:TrainingPackage, section:Module) {
  const next=structuredClone(target);
  const c=next.content;
  const from=source.content;
  const m=structuredClone(section);
  const id=uniqueKey("part");
  const same=target===source;
  const sourceIds=new Map<string,string>();
  function cite(key:string) {
    if(same || !key) return key;
    const cached=sourceIds.get(key);
    if(cached) return cached;
    const original=from.sources.find(s=>s.id===key);
    if(!original) throw Error("A source is missing from the original. Repair its citations first.");
    const matching=c.sources.find(s=>s.title===original.title && s.publisher===original.publisher && s.url===original.url && s.note===original.note && s.title.trim() && s.altUrl===original.altUrl);
    const newId=matching?.id ?? uniqueKey("source");
    if(!matching) c.sources.push({...original,id:newId,checked:""});
    sourceIds.set(key,newId);
    return newId;
  }
  function asset(key:string) {
    const original=from.assets?.find(a=>a.id===key);
    if(!original) throw Error("Missing embedded media. Use the complete JSON draft.");
    const newId=uniqueKey("media");
    (c.assets??=[]).push({...original,id:newId,sourceId:original.sourceId ? cite(original.sourceId) : undefined});
    return newId;
  }
  if(m.visualAssetId) m.visualAssetId=asset(m.visualAssetId);
  const pages=new Set(m.sections.flatMap(part=>part.sourceReferences?.flatMap(r=>r.slideNumbers??[])??[]));
  const mapping=new Map<number,number>();
  let page=c.slides.reduce((n,s)=>Math.max(n,s.n),0);
  if(!same) for(const slide of from.slides.filter(s=>s.stage===section.id || pages.has(s.n))) {
    if(!slide.assetId) throw Error("This slide is not embedded. Use a full Workshop draft.");
    const n=++page;
    c.slides.push({...slide,n,stage:id,assetId:asset(slide.assetId)});
    mapping.set(slide.n,n);
  }
  for(const part of m.sections) {
    part.sourceIds=part.sourceIds?.map(cite);
    for(const ref of part.sourceReferences??[]) {
      ref.sourceId=cite(ref.sourceId);
      if(!same && ref.slideNumbers?.length) {
        ref.slideNumbers=ref.slideNumbers.map(n=>{
          const newN=mapping.get(n);
          if(!newN) throw Error("A cited slide is missing. Check the original draft.");
          return newN;
        });
        if(ref.locator) ref.removedSlides=[...ref.slideNumbers];
      }
    }
  }
  const related=(item:{moduleId?:string})=>item.moduleId===section.id;
  m.id=id;
  if(same) m.title=(m.title||"Section")+" (copy)";
  m.questions=m.questions.map(q=>copyQuestion(q,id));
  m.scenarios=m.scenarios.map(q=>copyQuestion(q,id));
  if(target.manifest.format!=="awareness" && m.scenarios.length===1) {
    m.scenarios.push({...copyQuestion(m.scenarios[0],id),context:"",prompt:"",options:["","","",""],optionNotes:["","","",""],answer:0,rationale:""});
  }
  c.modules.push(m);
  c.diagnosticQuestions.push(...from.diagnosticQuestions.filter(related).map(q=>copyQuestion(q,id)));
  c.supplementaryQuestions.push(...from.supplementaryQuestions.filter(related).map(q=>copyQuestion(q,id)));
  c.flashcards.push(...from.flashcards.filter(related).map(f=>({...f,id:uniqueKey("card"),moduleId:id})));
  c.contrasts.push(...from.contrasts.filter(related).map(t=>({...t,moduleId:id})));
  c.glossary.push(...from.glossary.filter(related).map(t=>({...t,moduleId:id})));
  c.slideCount=c.slides.length;
  checkEditable(next);
  return refreshLinks(next);
}
