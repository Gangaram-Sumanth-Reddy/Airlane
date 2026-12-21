import { isAdmin } from "@/lib/admin-auth";
import { searchOperationsBookings } from "@/lib/booking-store";
import { readFilters } from "@/lib/operations-filters";
import { failure } from "@/lib/platform/http";
export async function GET(req:Request){
 if(!await isAdmin("bookings"))return Response.json({error:"Sign in with booking access."},{status:401});
 try{const f=readFilters(Object.fromEntries(new URL(req.url).searchParams));return Response.json(await searchOperationsBookings(f,new URL(req.url).searchParams.has("page")?20:1000));}catch(e){return failure(e);}
}
