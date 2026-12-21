import type { SiteCopy } from "@/lib/platform/public-site";

export function ManagedMedia({copy}:{copy?:SiteCopy}){
 const o=copy?.options;
 return <>{o?.items?.map((item,i)=><section key={i}><h3>{item.title}</h3><p>{item.body}</p>{item.image_url && <img src={item.image_url} alt={item.image_alt} loading="lazy" style={{maxWidth:"100%",maxHeight:220}}/>}</section>)}{o?.image_url && <img src={o.image_url} alt={o.image_alt||""} loading="lazy" style={{maxWidth:"100%",maxHeight:280,objectFit:"contain"}}/>}{o?.cta_url && o.cta_label && <a className="managed-cta" href={o.cta_url}>{o.cta_label}</a>}</>;
}
export function ManagedCopy({ copy }: { copy?: SiteCopy }) {
  if (!copy) return null;
  return (
    <section className="managed-copy">
      <h2>{copy.title}</h2>
      <p>{copy.body}</p><ManagedMedia copy={copy}/>
    </section>
  );
}
export function managedQuestions(body: string) {
  return body
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const [question, ...lines] = block.trim().split("\n");
      return { question, answer: lines.join(" ") };
    });
}
