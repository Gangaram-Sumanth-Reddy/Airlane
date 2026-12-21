import type {ContentOptions} from "./content-options";
import type { Tx } from "./db";

export type SiteCopy = { title: string; body: string; options?: Partial<ContentOptions> };
export type PassengerReview = {
  id: string;
  name: string;
  rating: number;
  quote: string;
  photo: boolean;
  sample?: boolean;
};
export type PublicWebsite = {
  copy: Record<string, SiteCopy>;
  reviews: PassengerReview[];
};

export async function publishedReviews(tx: Tx): Promise<PassengerReview[]> {
  const rows = await tx.rows(
    "SELECT id,first_name,rating,story,CASE WHEN photo_webp IS NULL THEN 0 ELSE 1 END AS photo FROM testimonials WHERE allow_publication AND moderation='Approved' ORDER BY featured DESC,display_order,created_at DESC,id",
  );
  const reviews = rows.map((r) => ({
    id: String(r.id),
    name: String(r.first_name),
    rating: Number(r.rating),
    quote: String(r.story),
    photo: Boolean(r.photo),
  }));
  return reviews;
}

export async function website(tx: Tx): Promise<PublicWebsite> {
  const [sections, reviews] = await Promise.all([
    tx.rows("SELECT id,title,body,presentation FROM site_content WHERE published=1"),
    publishedReviews(tx),
  ]);
  return {
    copy: Object.fromEntries(
      sections.filter(r=>{
        if(r.id!=="banner")return true;
        const options=JSON.parse(String(r.presentation)),day=new Date(Date.now()+19800000).toISOString().slice(0,10);
        return (!options.starts||options.starts<=day) && (!options.ends||options.ends>=day);
      }).map(r=>{
        const options=JSON.parse(String(r.presentation));
        const items=(options.items || []).filter((item:{visible:boolean})=>item.visible);
        const body=r.id==="faqs" && options.items?.length ? items.map((item:{title:string;body:string})=>item.title+"\n"+item.body).join("\n\n"):String(r.body);
        return [String(r.id),{title:String(r.title),body,options:{...options,items}}];
      }),
    ),
    reviews,
  };
}
