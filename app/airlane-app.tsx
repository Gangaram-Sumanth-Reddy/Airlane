"use client";

import {createContext,useContext, useCallback, useEffect, useEffectEvent, useLayoutEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { estimateFare, type FareRules, type ServiceRoute } from "@/lib/platform/fare";
import type { PublicWebsite } from "@/lib/platform/public-site";
import { ManagedMedia, ManagedCopy,managedQuestions } from "./managed-copy";
import { vehicleDetails, vehicleSlug, type Vehicle } from "@/lib/vehicle-details";
import { BookedVehicle } from "./booked-vehicle";
import { FaqContent } from "./faqs/faq-content";
import { LegalDocument } from "./legal-document";
import { rideFaqs } from "./ride-faqs";
import { ContactPage } from "./contact-page";
import { AboutPage } from "./desktop-about";
import heroStyles from "./desktop-hero.module.css";
import lookupStyles from "./booking-lookup.module.css";
import receipt from "./booking-confirmation.module.css";
import ride from "./saved-ride.module.css";
import { DesktopBookings, type BookingFilter } from "./desktop-bookings";
import { DesktopHomeSections } from "./desktop-home-sections";
import { PassengerAccount,LinkGuestBooking,accountRequest,type Session,type Account } from "./passenger-account";
import { PreferenceSelect } from "./preference-select";
import { Brand, WhatsAppMark } from "./brand-mark";
import {
  ArrowLeft, ArrowRight, Bell, CalendarDays, CarFront, Check, ChevronDown, ChevronRight, CircleHelp, CreditCard, BriefcaseBusiness,
  Clock3, Copy, Headphones, House, Mail, MapPin, Plane, Phone, UserRound,
  Users, MessageCircle, Search, X, LoaderCircle, Navigation, Send, SlidersHorizontal, Info, Plus, LockKeyhole, ShieldCheck, FileText, LogOut, Trash2,
} from "lucide-react";

type TripType = "Airport Pickup" | "Airport Drop";
type Booking = {
  id:string; taxPercent?:number; coupon?:string;stops?:string[]; waitingBlocks?:number; tripType:TripType; airport:string; pickup:string; drop:string; date:string; time:string; flight:string;
  name:string; phone:string; email:string; vehicle:Vehicle; fare:number; status:string; createdAt:string;
  driverName?:string; driverPhone?:string; vehicleRegistration?:string; vehicleDetails?:string;
};
type SavedLocation={id:string;label:string;address:string};
type Draft = Omit<Booking,"id"|"fare"|"status"|"createdAt">;
type Config = {businessAddress?:string;companyWebsite?:string;companyDescription?:string;website?:PublicWebsite;taxPercent?:number;rules?:Record<string,FareRules>;routes?:ServiceRoute[];company?:string;terminals?:{name:string;meeting_point:string}[];airports?:string[];prices:Record<Vehicle,number>;vehicleTypes:Vehicle[];supportPhone:string;supportEmail:string;whatsapp:string};
const defaultAirports=["Terminal 1 (T1) · Kempegowda International Airport (BLR)","Terminal 2 (T2) · Kempegowda International Airport (BLR)"];
const capacities:Record<Vehicle,string>={Hatchback:"Up to 3 passengers",Sedan:"Up to 4 passengers",SUV:"Up to 6 passengers","Tempo Traveller":"Up to 12 passengers"};
const fallbackPrices:Record<Vehicle,number>={Hatchback:800,Sedan:1100,SUV:1600,"Tempo Traveller":3200};

const fareCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const vehicleOrder:Vehicle[]=["Sedan","SUV","Hatchback","Tempo Traveller"];
const passengerOptions = Array.from({ length: 12 }, (_, index) => String(index + 1));
const luggageOptions = ["0", ...passengerOptions];
const initial:Draft={tripType:"Airport Pickup",airport:defaultAirports[0],pickup:defaultAirports[0],drop:"",date:"",time:"",flight:"",name:"",phone:"",email:"",vehicle:"Sedan"};
function dateMin(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date())}
function validTravelSchedule(date:string,time:string){
  if(!date||!time||date<dateMin()||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time))return false;
  const scheduledAt=Date.parse(`${date}T${time}:00+05:30`);
  return Number.isFinite(scheduledAt)&&scheduledAt>=Date.now();
}
const screenPaths:Record<string,string>={home:"/",booking:"/book-ride",vehicle:"/choose-vehicle",fare:"/fare-details",review:"/review-booking",bookings:"/my-bookings",lookup:"/find-booking",profile:"/profile","profile-about":"/profile/about","saved-locations":"/profile/saved-locations",payments:"/profile/payment-methods",preferences:"/profile/ride-preferences",support:"/help-support",faqs:"/faqs",contact:"/contact",about:"/about-airlane",terms:"/terms-and-conditions",privacy:"/privacy-policy"};

const standaloneScreens = new Set(["lookup", "faqs", "terms", "privacy", "about"]);
const profilePages = new Set(["profile", "saved-locations", "payments", "preferences", "support", "profile-about", "terms", "privacy"]);

function resolveScreenPath(pathname:string){
  const path=pathname.replace(/\/+$/,"")||"/";
  const track=path.match(/^\/my-bookings\/([^/]+)\/track$/);
  const driver=path.match(/^\/my-bookings\/([^/]+)\/(driver-call|driver-message|driver-chat)$/);
  const details=path.match(/^\/my-bookings\/([^/]+)$/);
  const confirmation=path.match(/^\/booking-confirmation\/([^/]+)$/);
  const dynamic=track||driver||details||confirmation;
  if(dynamic){
    let bookingId:string|undefined;
    try{bookingId=dynamic[1]?decodeURIComponent(dynamic[1]):undefined}catch{return {screen:"home",bookingId:undefined,driverAction:undefined,valid:false}}
    return {screen:track?"track":driver?"track":details?"details":"success",bookingId,driverAction:driver?(driver[2]==="driver-call"?"call":"message"):undefined,valid:Boolean(bookingId)};
  }
  // Confirmation and driver contact screens are booking-specific. A bare
  // screen URL cannot identify which booking to show, so it is not a page.
  if(path==="/booking-confirmation"||/^\/driver-(call|message|chat)$/.test(path))return {screen:"home",bookingId:undefined,driverAction:undefined,valid:false};
  const screen=Object.entries(screenPaths).find(([,route])=>route===path)?.[0];
  return {screen:screen||"home",bookingId:undefined,driverAction:undefined,valid:Boolean(screen)};
}

function pathForScreen(screen:string,bookingId?:string){
  const id=bookingId?encodeURIComponent(bookingId):"";
  if(screen==="details"&&id)return `/my-bookings/${id}`;
  if(screen==="track"&&id)return `/my-bookings/${id}/track`;
  if(["driver-call","driver-message","driver-chat"].includes(screen)&&id)return `/my-bookings/${id}/${screen}`;
  if(screen==="success")return id?`/booking-confirmation/${id}`:screenPaths.bookings;
  if(["driver-call","driver-message","driver-chat"].includes(screen)&&!id)return screenPaths.bookings;
  return screenPaths[screen]||"/";
}

function linkedTripType(url: URL, fallback: TripType): TripType {
  const trip = url.searchParams.get("trip");
  if (trip === "pickup") return "Airport Pickup";
  if (trip === "drop") return "Airport Drop";
  return fallback;
}

function FareEstimateRows({ fare, estimatedGstPercent = 5 }: { fare: number; estimatedGstPercent?: number }) {
  const totalPaise = Math.round(fare * 100);
  const basePaise = Math.round(totalPaise * 100 / (100 + estimatedGstPercent));
  const gstPaise = totalPaise - basePaise;

  return <>
    <div className="data-row"><span>Base fare</span><b>{fareCurrency.format(basePaise / 100)}</b></div>
    <div className="data-row"><span>Estimated GST ({estimatedGstPercent}%)</span><b>{fareCurrency.format(gstPaise / 100)}</b></div>
    <div className="data-row total"><span>Estimated total</span><b>{fareCurrency.format(fare)}</b></div>
  </>;
}

function PickupSchedule({ date, time }: Pick<Booking, "date" | "time">) {
  const dateTime = `${date}T${time}+05:30`;
  const pickup = new Date(dateTime);
  if (Number.isNaN(pickup.getTime())) return <>Pickup schedule unavailable</>;
  const zone = { timeZone: "Asia/Kolkata" };
  const day = pickup.toLocaleDateString("en-IN", { ...zone, weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const hour = pickup.toLocaleTimeString("en-IN", { ...zone, hour: "numeric", minute: "2-digit" });
  return <time dateTime={dateTime}>{day} · {hour} IST</time>;
}

function BookedJourney({ booking, connected = false }: { booking: Booking; connected?: boolean }) {
  const isPickup = booking.tripType === "Airport Pickup";
  return <section aria-label="Trip details">
    <h2>{isPickup ? "Airport pickup" : "Airport drop-off"}</h2>
    <dl className={connected ? ride.stops : receipt.stops}>
      <div><dt>{isPickup ? <Plane/> : <MapPin/>}Pickup</dt><dd>{isPickup ? booking.airport : booking.pickup}</dd></div>
      <div><dt>{isPickup ? <MapPin/> : <Plane/>}Drop-off</dt><dd>{isPickup ? booking.drop : booking.airport}</dd></div>
      <div><dt><CalendarDays/>Pickup date &amp; time</dt><dd><PickupSchedule date={booking.date} time={booking.time}/></dd></div>
    </dl>
  </section>;
}

function BookingReference({ id, copied, onCopy }: { id: string; copied: boolean; onCopy: () => void }) {
  return <div className={receipt.reference}>
    <span>Booking ID</span>
    <strong>{id}</strong>
    <button type="button" onClick={onCopy} aria-label={copied ? "Booking ID copied" : "Copy booking ID"}>
      {copied ? <Check size={16}/> : <Copy size={16}/>} <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  </div>;
}

function BookingConfirmation({ booking, copied, onCopy, onTrack, onDetails, onBookings }: {
  booking: Booking;
  copied: boolean;
  onCopy: () => void;
  onTrack: () => void;
  onDetails: () => void;
  onBookings: () => void;
}) {
  const isPast = booking.status === "Completed" || booking.status === "Cancelled";
  const statusTitle = isPast ? `Booking ${booking.status.toLowerCase()}` : "Booking confirmed";
  return <section className={receipt.page} aria-label="Booking confirmation">
    <button className={receipt.back} onClick={onBookings}><ArrowLeft size={17}/> My Bookings</button>
    <div className={receipt.card}>
      <header className={receipt.header}>
        <div className={receipt.status}>
          <span className={receipt.statusIcon} data-cancelled={booking.status === "Cancelled"} aria-hidden="true">
            {booking.status === "Cancelled" ? <X/> : <Check/>}
          </span>
          <h1>{statusTitle}</h1>
        </div>
        <BookingReference id={booking.id} copied={copied} onCopy={onCopy}/>
      </header>
      <div className={receipt.body}>
        <BookedJourney booking={booking}/>
        <section aria-label="Vehicle and fare">
          <h2>Vehicle &amp; fare</h2>
          <BookedVehicle booking={booking}/>
          <div className={receipt.breakdown}><FareEstimateRows fare={booking.fare} estimatedGstPercent={booking.taxPercent}/></div>
        </section>
      </div>
      <footer className={receipt.actions}>
        {!isPast && <button className="button primary" onClick={onTrack}>Track ride <ArrowRight size={17}/></button>}
        <button className={isPast ? "button primary" : "button ghost"} onClick={onDetails}>View booking details</button>
      </footer>
    </div>
  </section>;
}

export default function AirlaneApp({initialWebsite}:{initialWebsite?:PublicWebsite}={}){
  const pathname=usePathname();
  const [screen,setScreenState]=useState(()=>{const initialScreen=resolveScreenPath(pathname||"/").screen;return initialScreen==="booking"?"home":initialScreen}),[draft,setDraft]=useState<Draft>(initial),[selected,setSelected]=useState<Vehicle>("Sedan");
  const [desktopBooking, setDesktopBooking] = useState<Draft | null>(null);
  const desktopBookingOrigin = useRef<string | null>(null);
  const dismissDesktopBooking = useCallback(() => setDesktopBooking(null), []);
  const [driverContactSheet,setDriverContactSheet]=useState<"call"|"message"|null>(null);
  const [vehicleFirstFlow,setVehicleFirstFlow]=useState(false);
  const [editingDetail,setEditingDetail]=useState<"airport"|"location"|"schedule"|null>(null);
  const [config,setConfig]=useState<Config>({website:initialWebsite,prices:fallbackPrices,vehicleTypes:Object.keys(fallbackPrices) as Vehicle[],supportPhone:"+91 98765 43210",supportEmail:"support@airlane.in",whatsapp:"919876543210"});
  const airports=config.airports??defaultAirports;
  const [session,setSession]=useState<Session>({account:null,required:false,configured:false});
  const [accountReady,setAccountReady]=useState(false);
  const [bookings,setBookings]=useState<Booking[]>([]),[active,setActive]=useState<Booking|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(""),[toast,setToast]=useState(""),[copiedId,setCopiedId]=useState(""),[supportOrigin,setSupportOrigin]=useState("profile");
  const [tab,setTabState]=useState<BookingFilter>("upcoming");
  const [historyPage,setHistoryPage]=useState(1),[hasNextPage,setHasNextPage]=useState(false);
  const [historyCounts,setHistoryCounts]=useState({upcoming:0,completed:0,cancelled:0});
  const [cancelReason,setCancelReason]=useState(""),[requestingCancel,setRequestingCancel]=useState(false);
  function setTab(next:BookingFilter){setHistoryPage(1);setTabState(next);}
  const [savedLocations,setSavedLocations]=useState<SavedLocation[]>([]),[addingLocation,setAddingLocation]=useState(false),[locationLabel,setLocationLabel]=useState("Home"),[locationAddress,setLocationAddress]=useState("");
  const [preferredVehicle,setPreferredVehicle]=useState<Vehicle>("Sedan"),[passengerCount,setPassengerCount]=useState("1"),[luggageCount,setLuggageCount]=useState("1"),[bookingUpdates,setBookingUpdates]=useState(true),[locationAccess,setLocationAccess]=useState(false),[openFaq,setOpenFaq]=useState("");
  const [profileName,setProfileName]=useState("Guest passenger"),[profilePhone,setProfilePhone]=useState(""),[profileAvatar,setProfileAvatar]=useState(""),[profileLoggedOut,setProfileLoggedOut]=useState(false),[profileEditorOpen,setProfileEditorOpen]=useState(false),[logoutConfirm,setLogoutConfirm]=useState(false),[logoutPulse,setLogoutPulse]=useState(false);
  const [editName,setEditName]=useState("Guest passenger"),[editPhone,setEditPhone]=useState("9876543210"),[editAvatar,setEditAvatar]=useState("");
  const [deleteConfirm,setDeleteConfirm]=useState(false),[deletingBooking,setDeletingBooking]=useState(false),[hiddenDemoIds,setHiddenDemoIds]=useState<string[]>([]);
  const profileFileInput=useRef<HTMLInputElement>(null);
  const idempotency=useRef(""),submitting=useRef(false);
  function setScreen(nextScreen:string,bookingId=active?.id){
    if(nextScreen==="booking")nextScreen="home";
    const leavingConfirmation=screen==="success"&&nextScreen!=="success";
    setScreenState(nextScreen);
    if(typeof window==="undefined")return;
    const nextPath=pathForScreen(nextScreen,bookingId);
    if(window.location.pathname!==nextPath){
      const state={airlaneScreen:nextScreen,fromScreen:screen};
      const returningToVehicles = screen === "review" && nextScreen === "vehicle";
      if(leavingConfirmation || returningToVehicles)window.history.replaceState(state,"",nextPath);
      else window.history.pushState(state,"",nextPath);
      if (profilePages.has(nextScreen) || nextScreen === "review" || nextScreen === "track" || nextScreen === "details" || nextScreen === "success" || returningToVehicles || nextScreen === "lookup" || screen === "lookup") window.scrollTo({ top: 0, behavior: "instant" });
    }
  }
  useEffect(()=>{
    const route=resolveScreenPath(pathname||"/");
    if (route.screen === "booking") {
      const url = new URL(window.location.href);
      if (url.pathname !== pathname) return;
      const trip = bookingForTrip(initial, linkedTripType(url, initial.tripType));
      setDraft(trip);
      if (window.matchMedia("(min-width: 768px)").matches) setDesktopBooking(trip);
      setScreenState("home");
      window.history.replaceState({airlaneScreen: "home"}, "", "/");
      return;
    }
    if(!route.valid){setScreenState("home");if(window.location.pathname!=="/")window.history.replaceState(null,"", "/");return}
    setScreenState(route.screen);
    if(!route.bookingId)return;
    try{
      const stored=JSON.parse(localStorage.getItem("airlane-bookings")||"[]") as Booking[];
      const match=stored.find(booking=>booking.id===route.bookingId);
      if(match){setActive(match);if(route.driverAction==="call"||route.driverAction==="message")setDriverContactSheet(route.driverAction);}
      else{fetch("/api/bookings/"+encodeURIComponent(route.bookingId),{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}).then(async r=>{if(window.location.pathname!==pathname)return;if(r.ok)setActive((await r.json()).booking);else{setScreenState("bookings");window.history.replaceState(null,"",screenPaths.bookings);}}).catch(()=>setScreenState("bookings"));}
    }catch{setScreenState("bookings");window.history.replaceState(null,"",screenPaths.bookings)}
  },[pathname]);
  const navigateFromFooter = useEffectEvent((event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a") : null;
    if (!link || link.origin !== window.location.origin) return;
    if (link.pathname === screenPaths.lookup) {
      event.preventDefault();
      setScreen("lookup");
    } else if (link.pathname === screenPaths.booking) {
      event.preventDefault();
      const type = linkedTripType(new URL(link.href), draft.tripType);
      if (window.matchMedia("(min-width: 768px)").matches) {
        openDesktopBooking(type);
      } else {
        setDraft(bookingForTrip(draft, type));
        setError("");
        setScreen("home");
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    }
  });
  useEffect(() => {
    const footer = document.getElementById("site-footer");
    const handleClick = (event: MouseEvent) => navigateFromFooter(event);
    footer?.addEventListener("click", handleClick);
    return () => footer?.removeEventListener("click", handleClick);
  }, []);
  useEffect(() => {
    function openLinkedBooking() {
      if (window.location.pathname === "/" && window.location.hash === "#desktop-booking" &&
          window.matchMedia("(min-width: 768px)").matches) setDesktopBooking(initial);
    }
    openLinkedBooking();
    window.addEventListener("hashchange", openLinkedBooking);
    return () => window.removeEventListener("hashchange", openLinkedBooking);
  }, []);
  useEffect(()=>{if(screen!=="track")setDriverContactSheet(null)},[screen]);
  useEffect(()=>{fetch("/api/config").then(r=>r.ok?r.json():null).then(v=>v&&setConfig(v)).catch(()=>{});try{setBookings(JSON.parse(localStorage.getItem("airlane-bookings")||"[]"));setSavedLocations(JSON.parse(localStorage.getItem("airlane-saved-locations")||"[]"));setHiddenDemoIds(JSON.parse(localStorage.getItem("airlane-hidden-demo-bookings")||"[]"));const prefs=JSON.parse(localStorage.getItem("airlane-preferences")||"{}");if(prefs.vehicle)setPreferredVehicle(prefs.vehicle);if(prefs.passengers)setPassengerCount(prefs.passengers);if(prefs.luggage)setLuggageCount(prefs.luggage);if(typeof prefs.bookingUpdates==="boolean")setBookingUpdates(prefs.bookingUpdates);if(typeof prefs.locationAccess==="boolean")setLocationAccess(prefs.locationAccess);const profile=JSON.parse(localStorage.getItem("airlane-profile")||"null");if(profile){setProfileLoggedOut(Boolean(profile.loggedOut));if(profile.name)setProfileName(profile.name);if(profile.phone)setProfilePhone(profile.phone);if(profile.avatar)setProfileAvatar(profile.avatar)}}catch{}},[]);
  useEffect(()=>{
    function preventSaveWhileTyping(event:KeyboardEvent){
      if(!(event.metaKey||event.ctrlKey)||event.key.toLowerCase()!=="s")return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }
    document.addEventListener("keydown",preventSaveWhileTyping,true);
    return()=>document.removeEventListener("keydown",preventSaveWhileTyping,true);
  },[]);
  useEffect(()=>{if(toast){const t=window.setTimeout(()=>setToast(""),2300);return()=>clearTimeout(t)}},[toast]);
  const vehicleFare = (vehicle:Vehicle) => estimateFare(config.prices[vehicle] ?? fallbackPrices[vehicle], config.rules?.[vehicle], config.routes, {...draft,stops:draft.stops?.filter(v=>v.trim())});
  const fare=vehicleFare(selected);
  const vehicleRule=config.rules?.[selected],selectedRule=vehicleRule?.windows?.find(w=>draft.date>=w.from && draft.date<=w.to)?.rule || vehicleRule;
  const copy=config.website?.copy;
  const faqItems=copy?.faqs ? managedQuestions(copy.faqs.body) : rideFaqs;
  const visibleProfileName=profileLoggedOut?"Guest passenger":profileName;
  const visibleProfilePhone=profileLoggedOut?"No phone number saved":profilePhone;
  const isClosedBooking=Boolean(active&&(active.status==="Completed"||active.status==="Cancelled"));
  const trackStage = active?.status === "Completed" ? 2 : (active?.status === "Assigned" || active?.status === "In progress") ? 1 : 0;
  const upcoming=useMemo(()=>bookings.filter(b=>b.status!="Completed"&&b.status!="Cancelled"),[bookings]);
  const completed=useMemo(()=>bookings.filter(b=>b.status==="Completed"),[bookings]);
  const cancelled=useMemo(()=>bookings.filter(b=>b.status==="Cancelled"),[bookings]);
  const completedDisplay=completed;
  const cancelledDisplay=cancelled;
  function applySession(next:Session) {
    setSession(next);setAccountReady(true);
    if(next.account){const a=next.account,p=a.preferences;setDraft(v=>({...v,name:a.name,phone:a.phone.replace(/^\+91/,""),email:a.email}));setSavedLocations(a.locations);setPreferredVehicle(p.vehicle||"Sedan");setPassengerCount(String(p.passengers??1));setLuggageCount(String(p.luggage??1));setBookingUpdates(p.bookingUpdates??true);setLocationAccess(p.locationAccess??false);}
    else if(next.required){setSavedLocations([]);setBookings([]);setActive(null);setDraft(v=>({...v,name:"",phone:"",email:""}));setPreferredVehicle("Sedan");setPassengerCount("1");setLuggageCount("1");setBookingUpdates(true);setLocationAccess(false);}
  }
  useEffect(()=>{let live=true;accountRequest("account").then(s=>{if(live)applySession(s);}).catch(()=>{if(live)setToast("Passenger account is temporarily unavailable.");});return()=>{live=false;};},[]);
  useEffect(()=>{
    if(!session.account||!["bookings","details","track","success"].includes(screen))return;
    let live=true,running=false;
    async function sync(){if(running||document.hidden)return;running=true;try{
      if(screen==="bookings"){
        const r=await fetch("/api/passenger/history?page="+historyPage+"&filter="+tab,{cache:"no-store"});
        if(r.status===401){if(live)applySession({...session,account:null});return;}
        if(!r.ok)throw Error();const data=await r.json();if(live){setBookings(data.bookings);setHistoryCounts(data.counts);setHasNextPage(data.more);if(!data.bookings.length&&historyPage>1)setHistoryPage(historyPage-1);}
      }else{
        const id=resolveScreenPath(window.location.pathname).bookingId;if(!id)return;
        const r=await fetch("/api/bookings/"+encodeURIComponent(id),{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
        if(r.ok){const data=await r.json();if(live)setActive(data.booking);}
        else if(live&&r.status===404){setActive(null);setScreen("bookings");}
      }
    }catch{if(live)setToast("Could not refresh your ride details.");}finally{running=false;}}
    void sync();const timer=window.setInterval(sync,30000);window.addEventListener("focus",sync);document.addEventListener("visibilitychange",sync);return()=>{live=false;clearInterval(timer);window.removeEventListener("focus",sync);document.removeEventListener("visibilitychange",sync);};
  },[session.account?.id,screen,historyPage,tab]);
  async function saveAccountChange(patch:Partial<Pick<Account,"preferences"|"locations">>){
    const a=session.account;if(!a)return;
    try{const result=await accountRequest("profile",{name:a.name,email:a.email,revision:a.revision,...patch});applySession({...session,account:result.account});}
    catch(e){setToast(e instanceof Error?e.message:"Could not save changes.");const fresh=await accountRequest("account").catch(()=>null);if(fresh)applySession(fresh);}
  }
  function update<K extends keyof Draft>(key:K,value:Draft[K]){setDraft(s=>({...s,[key]:value}))}
  function selectVehicle(vehicle:Vehicle){setSelected(vehicle);update("vehicle",vehicle)}
  function savePreferences(patch:Partial<{vehicle:Vehicle;passengers:string;luggage:string;bookingUpdates:boolean;locationAccess:boolean}>){
    const next={vehicle:preferredVehicle,passengers:passengerCount,luggage:luggageCount,bookingUpdates,locationAccess,...patch};
    if(session.account){void saveAccountChange({preferences:{...next,passengers:Number(next.passengers),luggage:Number(next.luggage)}});return;}
    setPreferredVehicle(next.vehicle);setPassengerCount(next.passengers);setLuggageCount(next.luggage);setBookingUpdates(next.bookingUpdates);setLocationAccess(next.locationAccess);
    localStorage.setItem("airlane-preferences",JSON.stringify(next));
  }
  function addSavedLocation(){
    const address=locationAddress.trim();if(!address){setToast("Enter a location to save it.");return}
    const next=[...savedLocations,{id:`loc-${Date.now()}`,label:locationLabel,address}];if(session.account){void saveAccountChange({locations:next});setAddingLocation(false);setLocationAddress("");return;}setSavedLocations(next);localStorage.setItem("airlane-saved-locations",JSON.stringify(next));setLocationAddress("");setAddingLocation(false);setToast("Location saved.");
  }
  function removeSavedLocation(id:string){const next=savedLocations.filter(item=>item.id!==id);if(session.account){void saveAccountChange({locations:next});return;}setSavedLocations(next);localStorage.setItem("airlane-saved-locations",JSON.stringify(next))}
  function openProfileEditor(){setEditName(profileLoggedOut?"":profileName);setEditPhone(profileLoggedOut?"":profilePhone.replace(/^\+91\s*/,"").replace(/\D/g,"").slice(-10));setEditAvatar(profileLoggedOut?"":profileAvatar);setProfileEditorOpen(true)}
  function saveProfile(){const name=editName.trim(),digits=editPhone.replace(/\D/g,"").slice(-10);if(!name){setToast("Enter your full name.");return}if(digits.length!==10){setToast("Enter a 10-digit Indian mobile number.");return}const profile={name,phone:`+91 ${digits}`,avatar:editAvatar,loggedOut:false};localStorage.setItem("airlane-profile",JSON.stringify(profile));setProfileName(profile.name);setProfilePhone(profile.phone);setProfileAvatar(profile.avatar);setProfileLoggedOut(false);setProfileEditorOpen(false);setToast("Profile updated.")}
  function handleProfileImage(file?:File){if(!file)return;if(!file.type.startsWith("image/")){setToast("Choose an image file.");return}if(file.size>1024*1024){setToast("Choose an image under 1 MB.");return}const reader=new FileReader();reader.onload=()=>setEditAvatar(typeof reader.result==="string"?reader.result:"");reader.readAsDataURL(file)}
  function performLogout(){setLogoutPulse(true);window.setTimeout(()=>{const profile={loggedOut:true};localStorage.setItem("airlane-profile",JSON.stringify(profile));setProfileLoggedOut(true);setProfileAvatar("");setProfileName("Guest passenger");setProfilePhone("");setLogoutConfirm(false);setLogoutPulse(false);setProfileEditorOpen(false);setScreen("profile");setToast("You’re logged out. Your bookings are still saved.")},650)}
  async function deleteActiveBooking(){
    if(!active)return;
    if(active.status!=="Completed"&&active.status!=="Cancelled"){setToast("Cancel this booking first. It can be deleted after its status changes to Cancelled.");return}
    setDeletingBooking(true);
    try{
      if(active.id.startsWith("DEMO-")){
        const next=[...new Set([...hiddenDemoIds,active.id])];setHiddenDemoIds(next);localStorage.setItem("airlane-hidden-demo-bookings",JSON.stringify(next));
      }else{
        const response=await fetch(`/api/bookings/${encodeURIComponent(active.id)}`,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone:active.phone})});
        const result=await response.json().catch(()=>null);if(!response.ok)throw new Error(result?.error||"Could not delete this booking.");
        const next=bookings.filter(booking=>booking.id!==active.id);setBookings(next);if(!session.account)localStorage.setItem("airlane-bookings",JSON.stringify(next.slice(0,50)));
      }
      setDeleteConfirm(false);setActive(null);setScreen("bookings");setToast("Booking deleted from your history.");
    }catch(error){setToast(error instanceof Error?error.message:"Could not delete this booking right now.")}finally{setDeletingBooking(false)}
  }
  function openBooking(type:TripType){setError("");setVehicleFirstFlow(false);setSelected(preferredVehicle);idempotency.current="";setDraft(s=>({...s,tripType:type,vehicle:preferredVehicle,airport:s.airport||airports[0],pickup:type==="Airport Pickup"?(s.airport||airports[0]):"",drop:type==="Airport Drop"?(s.airport||airports[0]):"",flight:""}));setScreen("booking")}
  function findRides(){
    desktopBookingOrigin.current = null;
    const location=draft.tripType==="Airport Pickup"?draft.drop:draft.pickup;
    if(!draft.airport||!location.trim()){setError("Add your airport and location to continue.");return}
    if(!validTravelSchedule(draft.date,draft.time)){setError("Choose a valid future travel date and pickup time.");return}
    setError("");setVehicleFirstFlow(true);setSelected(preferredVehicle);update("vehicle",preferredVehicle);setScreen("vehicle");window.scrollTo({top:0,behavior:"smooth"});
  }
  function changeTrip(type:TripType){setDraft(s=>({...s,tripType:type,pickup:type==="Airport Pickup"?s.airport:"",drop:type==="Airport Drop"?s.airport:"",flight:""}));setError("")}
  function nextVehicle(){setError("");if(!validTravelSchedule(draft.date,draft.time)){setError("Choose a valid future travel date and pickup time.");return}const location=draft.tripType==="Airport Pickup"?draft.drop:draft.pickup;if(!location.trim()||!draft.airport||!draft.name.trim()||!draft.phone.trim()||!draft.email.trim()){setError("Fill in the required trip and passenger details.");return}if(!/^[6-9]\d{9}$/.test(draft.phone)){setError("Enter a valid 10-digit Indian mobile number.");return}if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)){setError("Enter a valid email address.");return}setDraft(s=>({...s,pickup:s.tripType==="Airport Pickup"?s.airport:s.pickup,drop:s.tripType==="Airport Drop"?s.airport:s.drop}));setScreen(vehicleFirstFlow?"fare":"vehicle")}
  async function confirmBooking(){if(submitting.current)return;if(!session.required&&(!draft.name.trim()||!/^([6-9]\d{9})$/.test(draft.phone)||!/^\S+@\S+\.\S+$/.test(draft.email))){setError("Enter your full name, mobile number and booking email.");return;}setError("");if(!validTravelSchedule(draft.date,draft.time)){setError("Choose a valid future travel date and pickup time.");return}submitting.current=true;setLoading(true);const key=idempotency.current||(idempotency.current=crypto.randomUUID());try{const response=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...draft,name:draft.name.trim()||"Guest passenger",phone:draft.phone?`+91${draft.phone}`:"",email:draft.email.trim(),vehicle:selected,stops:selectedRule?.extra_stop?draft.stops?.filter(v=>v.trim()):undefined,coupon:selectedRule?.promotion?draft.coupon:undefined,expectedFare:fare,idempotencyKey:key})});const body=await response.json();if(!response.ok){if(response.status===409){const latest=await fetch("/api/config");if(latest.ok)setConfig(await latest.json());}throw new Error(body.error||"Booking could not be saved.");}const b=body.booking as Booking;const updated=[b,...bookings.filter(x=>x.id!==b.id)];setBookings(updated);if(!session.account)localStorage.setItem("airlane-bookings",JSON.stringify(updated.slice(0,50)));setActive(b);idempotency.current="";setScreen("success",b.id)}catch(e){const message=e instanceof Error?e.message:"Booking could not be saved. Please try again.";setError(message);setToast(message)}finally{submitting.current=false;setLoading(false)}}
  async function copyReference(text:string){try{if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);else{const field=document.createElement("textarea");field.value=text;field.setAttribute("readonly","");field.style.position="fixed";field.style.opacity="0";document.body.appendChild(field);field.select();const copied=document.execCommand("copy");field.remove();if(!copied)throw new Error("Copy unavailable")}setCopiedId(text);window.setTimeout(()=>setCopiedId(current=>current===text?"":current),1800)}catch{setToast("Could not copy the booking ID")}}
  function back(){setError("");setEditingDetail(null);
    if (screen === "review") {
      if (window.history.state?.fromScreen === "vehicle") window.history.back();
      else setScreen("vehicle");
      return;
    }
    if (screen === "vehicle" && desktopBookingOrigin.current && window.matchMedia("(min-width: 768px)").matches) {
      setScreen(desktopBookingOrigin.current);
      setDesktopBooking(draft);
      return;
    }
    if (screen === "details" || screen === "track") {
      if (["bookings", "details", "track"].includes(window.history.state?.fromScreen)) window.history.back();
      else setScreen("bookings");
      return;
    }
    setScreen(screen==="driver-call"||screen==="driver-message"?"track":screen==="driver-chat"?"driver-message":screen==="vehicle"?(vehicleFirstFlow?"home":"booking"):screen==="booking"?(vehicleFirstFlow?"vehicle":"home"):screen==="fare"?(vehicleFirstFlow?"booking":"vehicle"):"home")}
  function openDetails(b:Booking){setActive(b);setScreen("details",b.id)}
  function openTrack(b:Booking){setActive(b);setScreen("track",b.id)}
  function openDriverAction(action:"driver-call"|"driver-message",booking:Booking){setActive(booking);setDriverContactSheet(action==="driver-call"?"call":"message")}
  function openDesktopBooking(type = draft.tripType) {
    setDesktopBooking(bookingForTrip(draft, type));
  }

  function continueDesktopBooking(trip: Draft) {
    if (screen !== "vehicle") desktopBookingOrigin.current = screen;
    setVehicleFirstFlow(true);
    setSelected(preferredVehicle);
    setDraft({ ...trip, vehicle: preferredVehicle });
    idempotency.current = "";
    setError("");
    setDesktopBooking(null);
    setScreen("vehicle");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function navigateDesktop(target:string){
    if (target === "bookings" || target === "about" || target === "contact" || target === "profile") {
      setScreen(target);
      window.scrollTo({top: 0, behavior: "instant"});
      return;
    }
    setScreen("home");
    window.setTimeout(()=>document.getElementById(target)?.scrollIntoView({behavior:"smooth",block:"start"}),30);
  }

  const homeLocationField=<div className="home-detail-row home-location-row" onClick={event => {
    if (event.target instanceof Element && !event.target.closest("button, input, label")) {
      event.currentTarget.querySelector("input")?.focus();
    }
  }}>
    <span className="home-detail-icon"><MapPin/></span>
    <LocationField className="home-inline-location" label={draft.tripType==="Airport Pickup"?"Drop Location":"Pickup Location"} icon={<MapPin/>} placeholder={draft.tripType==="Airport Pickup"?"Search for your drop location":"Search for your pickup location"} value={draft.tripType==="Airport Pickup"?draft.drop:draft.pickup} onChange={value=>update(draft.tripType==="Airport Pickup"?"drop":"pickup",value)}/>
    <ChevronDown aria-hidden="true"/>
  </div>;
  const homeAirportField=<label className="home-detail-row home-airport-row">
    <span className="home-detail-icon"><Plane/></span>
    <span className="home-detail-copy"><b>Airport</b><small aria-hidden="true">{draft.airport || "Select airport"}</small></span>
    <ChevronDown aria-hidden="true"/>
    <select className="row-select" aria-label="Airport" value={draft.airport} onChange={e=>{update("airport",e.target.value);update(draft.tripType==="Airport Pickup"?"pickup":"drop",e.target.value)}}><option value="">Select airport</option>{airports.map(airport=><option key={airport} value={airport}>{airport}</option>)}</select>
  </label>;

  const bookingPager=session.required&&!session.account?<PassengerAccount session={session} onChange={applySession}/>:session.account&&(hasNextPage||historyPage>1)?<nav className="account-pager" aria-label="Booking pages"><button disabled={historyPage===1} onClick={()=>setHistoryPage(p=>p-1)}>Previous</button><span>Page {historyPage}</span><button disabled={!hasNextPage} onClick={()=>setHistoryPage(p=>p+1)}>Next</button></nav>:null;
  const bookingAccountControl=<>{bookingPager}{session.account&&<LinkGuestBooking onLinked={()=>window.dispatchEvent(new Event("focus"))}/>}</>;
  const bookingGroups = { upcoming, completed: completedDisplay, cancelled: cancelledDisplay };
  const bookingCards = screen === "bookings" ? bookingGroups[tab].map(booking => (
    <article className="booking-card booking-list-card" key={booking.id} aria-label={`Booking ${booking.id}`}>
      <span className="booking-list-head">
        <Image src={`/images/vehicles/${vehicleSlug[booking.vehicle]}.png`} alt="" width={640} height={327} sizes="100px" />
        <span className="booking-list-topline">
          <b>{booking.vehicle}</b>
          <i className={`status ${booking.status.toLowerCase()}`}>{booking.status === "Confirmed" ? "Upcoming" : booking.status}</i>
        </span>
        <span className="booking-list-id-price"><b>{booking.id}</b><strong>₹{booking.fare.toLocaleString("en-IN")}</strong></span>
      </span>
      <div className="booking-list-schedule">
        <CalendarDays size={18} aria-hidden="true"/>
        <div><span>Scheduled pickup</span><PickupSchedule date={booking.date} time={booking.time}/></div>
      </div>
      <div className="booking-list-actions">
        <button type="button" className="booking-list-details" onClick={() => openDetails(booking)}>View details</button>
        {tab === "upcoming" && <button type="button" className="booking-list-track" onClick={() => openTrack(booking)}>Track ride</button>}
      </div>
    </article>
  )) : [];

  const lookupPage = screen === "lookup" && (
    <BookingLookup onBookings={() => setScreen("bookings")} onFound={booking => {
      const next = [booking, ...bookings.filter(item => item.id !== booking.id)];
      setActive(booking);
      setBookings(next);
      if(!session.account)localStorage.setItem("airlane-bookings", JSON.stringify(next.slice(0, 50)));
      setScreen("details", booking.id);
    }} />
  );
  const flowContent=()=> <main className={`screen ${screen==="home"?"home-screen":""} ${screen==="vehicle"?"vehicle-flow":""} ${screen==="review"?"review-flow":""} ${screen==="track"?"track-flow":""} ${screen==="details"?"booking-view-flow":""} ${screen==="success"?"no-nav success-flow":""} ${screen==="driver-chat"?"chat-flow":""}`}>
    {screen==="home"&&<div className="home-landing"><ManagedCopy copy={copy?.banner}/><ManagedCopy copy={copy?.home}/>
      <section className="home-hero" aria-label="Book your airport ride">
        <div className={heroStyles.mobileScene} role="img" aria-label="A pearl-white Airlane sedan beside a passenger plane"/>
        <div className="home-hero-fade" aria-hidden="true"/>
        <HomeHeader onNotifications={()=>setToast("No new notifications.")}/>
      </section>
      <section className="home-booking-panel" aria-label="Plan your airport ride">
        <div className="home-trip-toggle" aria-label="Trip type">
          <button className={draft.tripType==="Airport Pickup"?"selected":""} onClick={()=>changeTrip("Airport Pickup")}><Plane size={20}/>Airport Pickup</button>
          <button className={draft.tripType==="Airport Drop"?"selected":""} onClick={()=>changeTrip("Airport Drop")}><Navigation size={20}/>Airport Drop</button>
        </div>
        {draft.tripType==="Airport Pickup"?<>{homeAirportField}{homeLocationField}</>:<>{homeLocationField}{homeAirportField}</>}
        <div className="home-detail-row home-date-row">
          <span className="home-detail-icon"><CalendarDays/></span>
          <span className="home-detail-copy"><b>Pickup Date &amp; Time</b><span className="home-date-controls"><input aria-label="Travel date" type="date" min={dateMin()} required value={draft.date} onChange={e=>update("date",e.target.value)}/><input aria-label="Pickup time" type="time" required value={draft.time} onChange={e=>update("time",e.target.value)}/></span></span>
          <ChevronRight aria-hidden="true"/>
        </div>
        <InlineError error={error}/><button className="button primary full home-find-rides" onClick={findRides}>Find Rides <ArrowRight size={21}/></button>
      </section>
    </div>}
    {screen==="booking"&&<><PageHeader title="Book a Ride" onBack={back}/><Progress step={vehicleFirstFlow?2:1}/><div className="segmented"><button className={draft.tripType==="Airport Pickup"?"selected":""} onClick={()=>changeTrip("Airport Pickup")}>Airport Pickup</button><button className={draft.tripType==="Airport Drop"?"selected":""} onClick={()=>changeTrip("Airport Drop")}>Airport Drop</button></div><div className="field"><label htmlFor="booking-airport">{draft.tripType==="Airport Pickup"?"Arrival airport":"Departure airport"}</label><div className="input-wrap"><i><MapPin/></i><select id="booking-airport" value={draft.airport} onChange={e=>{update("airport",e.target.value);update(draft.tripType==="Airport Pickup"?"pickup":"drop",e.target.value)}}>{airports.map(a=><option key={a}>{a}</option>)}</select></div></div>{draft.tripType==="Airport Pickup"?<LocationField label="Drop location" icon={<Navigation/>} placeholder="Search any destination" value={draft.drop} onChange={v=>update("drop",v)}/>:<LocationField label="Pickup location" icon={<MapPin/>} placeholder="Search any pickup address" value={draft.pickup} onChange={v=>update("pickup",v)}/>}<div className="two-cols"><Field label="Travel date" icon={<CalendarDays/>} type="date" min={dateMin()} required value={draft.date} onChange={v=>update("date",v)}/><Field label="Pickup time" icon={<Clock3/>} type="time" required value={draft.time} onChange={v=>update("time",v)}/></div><Field label="Flight number (optional)" icon={<Plane/>} placeholder="e.g. AI 567" value={draft.flight} onChange={v=>update("flight",v)}/><h3 className="form-section-title">Passenger details</h3><div className="two-cols"><Field label="Full name" icon={<UserRound/>} placeholder="Your name" value={draft.name} onChange={v=>update("name",v)}/><Field label="Phone number" icon={<Phone/>} type="tel" prefix="+91" inputMode="numeric" maxLength={10} autoComplete="tel-national" placeholder="10-digit number" value={draft.phone} onChange={v=>update("phone",v.replace(/\D/g,"").slice(0,10))}/></div><Field label="Email for confirmation" icon={<Mail/>} type="email" placeholder="you@example.com" value={draft.email} onChange={v=>update("email",v)}/><InlineError error={error}/><button className="button primary full" onClick={nextVehicle}>Continue <ArrowRight size={18}/></button></>}
    {screen==="vehicle"&&<section className="vehicle-screen">
      <header className="vehicle-page-header"><button className="vehicle-back" onClick={back} aria-label="Go back"><ArrowLeft/></button><h1>Select Vehicle</h1><span/></header>
      <div className="vehicle-options">{vehicleOrder.filter(v=>config.vehicleTypes.includes(v)).map(v=>{const details=vehicleDetails[v];return <button key={v} className={`vehicle-card ${selected===v?"active":""}`} aria-pressed={selected===v} onClick={()=>selectVehicle(v)}>
        <span className={`vehicle-art vehicle-art-${vehicleSlug[v]}`}><Image src={`/images/vehicles/${vehicleSlug[v]}.png`} alt={`${details.title} vehicle`} width={640} height={327} sizes="(max-width: 390px) 100px, 126px"/></span>
        <span className="vehicle-info"><b>{details.title}</b><small>{details.description}</small><span className="vehicle-meta"><span><UserRound/>{details.seats} seats</span><i/><span><BagIcon/>{details.bags} bags</span></span></span>
        <span className="vehicle-price"><strong>₹{vehicleFare(v).toLocaleString("en-IN")}</strong><small>estimated fare</small></span>
        {selected===v&&<i className="vehicle-check"><Check size={16}/></i>}
      </button>})}</div>
      {config.routes?.some(r=>r.airport===draft.airport) && <label className="field">Airport route<select value={config.routes.find(r=>r.airport===draft.airport && r.location===(draft.tripType==="Airport Pickup"?draft.drop:draft.pickup))?.id || ""} onChange={e=>{const r=config.routes?.find(r=>r.id===e.target.value);if(r)update(draft.tripType==="Airport Pickup"?"drop":"pickup",r.location);}}><option value="" disabled>Current city address</option>{config.routes.filter(r=>r.airport===draft.airport).map(r=><option key={r.id} value={r.id}>{r.location} · {r.distance_km} km · {r.travel_minutes} min</option>)}</select></label>}
      {!!selectedRule?.waiting_charge && <label className="field">Extra waiting time<select value={draft.waitingBlocks || 0} onChange={e=>setDraft(old=>({...old,waitingBlocks:Number(e.target.value)}))}>{Array.from({length:13},(_,i)=><option value={i} key={i}>{i*15} minutes</option>)}</select></label>}
      {!!selectedRule?.extra_stop && <label className="field">Additional stops (one address per line, up to three)<textarea value={draft.stops?.join("\n")||""} onChange={e=>setDraft(old=>({...old,stops:e.target.value.split("\n").slice(0,3)}))}/></label>}
      {selectedRule?.promotion && <label className="field">Coupon code<input maxLength={32} value={draft.coupon||""} onChange={e=>setDraft(old=>({...old,coupon:e.target.value.toUpperCase()}))}/></label>}
      <p className="vehicle-disclaimer">Your fare is an estimate. No online payment is collected.</p>
      <footer className="vehicle-footer"><button className="button primary full" onClick={()=>setScreen("review")}>Continue <ArrowRight size={21}/></button></footer>
    </section>}
    {screen==="fare"&&<><PageHeader title="Fare Details" onBack={back}/><Progress step={3}/><div className="fare-hero"><CarFront size={34}/><span>{selected}</span><b>₹{fare.toLocaleString("en-IN")}</b></div><div className="info-card"><h3>Estimated fare breakdown</h3><FareEstimateRows fare={fare} estimatedGstPercent={config.taxPercent}/></div><p className="notice">No online payment is collected. Airlane will confirm trip coordination separately.</p><button className="button primary full" onClick={()=>setScreen("review")}>Review Booking <ArrowRight size={18}/></button></>}
    {screen==="review"&&<section className="booking-details-screen">
      <PageHeader title="Booking Details" onBack={back}/>
      <div className="details-trip-column">
        <div className="details-vehicle-card">
          <span className={`details-vehicle-art vehicle-art-${vehicleSlug[selected]}`}><Image src={`/images/vehicles/${vehicleSlug[selected]}.png`} alt={`${selected} vehicle`} width={640} height={327} sizes="112px"/></span>
          <div className="details-vehicle-copy"><b>{selected}</b><span><UserRound/> {vehicleDetails[selected].seats} seats <i/> <BagIcon/> {vehicleDetails[selected].bags} bags</span></div>
          <strong>₹{fare.toLocaleString("en-IN")}</strong>
        </div>
        <div className="details-journey-card">
          <div className="details-journey-row">
            <span className={`journey-marker ${draft.tripType==="Airport Pickup"?"airport-marker":"pickup-marker"}`}>{draft.tripType==="Airport Pickup"&&<Plane/>}</span><div className="details-journey-copy"><b>Pickup</b><span>{(draft.tripType==="Airport Pickup"?draft.airport:draft.pickup) || "Add a pickup location"}</span></div>
            <button aria-label="Edit pickup" onClick={()=>setEditingDetail(editingDetail===(draft.tripType==="Airport Pickup"?"airport":"location")?null:(draft.tripType==="Airport Pickup"?"airport":"location"))}>Edit</button>
            {editingDetail==="location"&&draft.tripType==="Airport Drop"&&<div className="details-inline-editor"><LocationField label="Pickup location" icon={<MapPin/>} placeholder="Search pickup location" value={draft.pickup} onChange={v=>update("pickup",v)}/></div>}
            {editingDetail==="airport"&&draft.tripType==="Airport Pickup"&&<div className="details-inline-editor"><label className="field"><span>Airport terminal</span><span className="input-wrap"><i><Plane/></i><select value={draft.airport} onChange={e=>{update("airport",e.target.value);update("pickup",e.target.value)}}>{airports.map(a=><option key={a}>{a}</option>)}</select></span></label></div>}
          </div>
          <div className="details-journey-row">
            <span className={`journey-marker ${draft.tripType==="Airport Pickup"?"location-marker":"airport-marker"}`}>{draft.tripType==="Airport Pickup"?<MapPin/>:<Plane/>}</span><div className="details-journey-copy"><b>Drop-off</b><span>{(draft.tripType==="Airport Pickup"?draft.drop:draft.airport) || "Add a drop-off location"}</span></div>
            <button aria-label="Edit drop-off" onClick={()=>setEditingDetail(editingDetail===(draft.tripType==="Airport Pickup"?"location":"airport")?null:(draft.tripType==="Airport Pickup"?"location":"airport"))}>Edit</button>
            {editingDetail==="location"&&draft.tripType==="Airport Pickup"&&<div className="details-inline-editor"><LocationField label="Drop location" icon={<MapPin/>} placeholder="Search drop location" value={draft.drop} onChange={v=>update("drop",v)}/></div>}
            {editingDetail==="airport"&&draft.tripType==="Airport Drop"&&<div className="details-inline-editor"><label className="field"><span>Airport terminal</span><span className="input-wrap"><i><Plane/></i><select value={draft.airport} onChange={e=>{update("airport",e.target.value);update("drop",e.target.value)}}>{airports.map(a=><option key={a}>{a}</option>)}</select></span></label></div>}
          </div>
          <div className="details-journey-row">
            <span className="journey-marker date-marker"><CalendarDays/></span><div className="details-journey-copy"><b>Date &amp; time</b><span>{[formatDate(draft.date), formatTime(draft.time)].filter(Boolean).join(" · ") || "Choose a date and time"}</span></div>
            <button aria-label="Edit date and time" onClick={()=>setEditingDetail(editingDetail==="schedule"?null:"schedule")}>Edit</button>
            {editingDetail==="schedule"&&<div className="details-inline-editor details-schedule-editor"><Field label="Travel date" icon={<CalendarDays/>} type="date" min={dateMin()} required value={draft.date} onChange={v=>update("date",v)}/><Field label="Pickup time" icon={<Clock3/>} type="time" required value={draft.time} onChange={v=>update("time",v)}/></div>}
          </div>
        </div>
      </div>
      <aside className="details-fare-summary" aria-label="Fare summary">
        <div className="details-fare-card">
          <h2>Fare Estimate</h2>
          <FareEstimateRows fare={fare} estimatedGstPercent={config.taxPercent}/>
        </div>
        <p className="details-disclaimer"><CircleHelp/> <span>Your final fare may vary. No online payment is collected.</span></p>
        <InlineError error={error}/>
        {session.required&&(!session.account?.name||!session.account?.email)&&<PassengerAccount checkout key={session.account?.id||"guest"} session={session} onChange={applySession}/>}
        {!session.required&&accountReady&&<div className="guest-contact"><h3>Passenger details</h3><label>Full name<input autoComplete="name" value={draft.name} onChange={e=>update("name",e.target.value)}/></label><label>Mobile number<input type="tel" autoComplete="tel-national" placeholder="10-digit mobile number" value={draft.phone} onChange={e=>update("phone",e.target.value.replace(/\D/g,"").slice(0,10))}/></label><label>Booking email<input type="email" autoComplete="email" value={draft.email} onChange={e=>update("email",e.target.value)}/></label></div>}
        {config.terminals?.find(t=>t.name===draft.airport)?.meeting_point&&draft.tripType==="Airport Pickup"&&<p className="details-disclaimer">Meeting point · {config.terminals.find(t=>t.name===draft.airport)?.meeting_point}</p>}
        <footer className="details-footer"><button className="button primary full" disabled={loading||!accountReady||(session.required&&(!session.account?.name||!session.account?.email))} onClick={confirmBooking}>{loading?<><LoaderCircle className="spin"/> Saving booking…</>:<>Confirm Booking <ArrowRight size={21}/></>}</button></footer>
      </aside>
    </section>}
    {screen === "success" && active && <BookingConfirmation booking={active} copied={copiedId === active.id}
      onCopy={() => copyReference(active.id)} onTrack={() => openTrack(active)}
      onDetails={() => openDetails(active)} onBookings={() => setScreen("bookings")}/>}
    {screen === "track" && active && <section className={ride.page}>
      <header className={ride.header}>
        <button className="icon-button" aria-label="Go back" onClick={back}><ArrowLeft/></button>
        <h1>Track Ride</h1>
        <button className="icon-button" aria-label="Open Help & Support" onClick={() => { setSupportOrigin("track"); setScreen("support"); }}><CircleHelp/></button>
      </header>
      <div className={ride.columns}>
        <div className={ride.card}>
          <BookedJourney booking={active} connected/>
          <button className={ride.detailsLink} onClick={() => openDetails(active)}>View booking details <ArrowRight size={17}/></button>
        </div>
        <div className={ride.card}>
          <h2>{active.status === "Completed" ? "Ride completed" : active.status === "Cancelled" ? "Booking cancelled" : active.status === "In progress" ? "Trip in progress" : active.status === "Assigned" ? "Driver assigned" : "Booking confirmed"}</h2>
          {active.status !== "Cancelled" && <ol className={ride.progress} aria-label="Ride progress">
            {["Booked", "Driver assigned", "Completed"].map((label, index) => <li key={label} aria-current={index === trackStage ? "step" : undefined} data-reached={index <= trackStage}>
              <span aria-hidden="true">{index <= trackStage ? <Check/> : index === 1 ? <UserRound/> : <MapPin/>}</span>{label}
            </li>)}
          </ol>}
          <BookedVehicle booking={active}/>
          <section className={ride.driver} aria-label="Driver details">
            <h3>Your driver</h3>
            <p>{active.driverName || (active.driverPhone ? "Assigned driver" : isClosedBooking ? "No driver details on file." : "Driver details will appear here once assigned.")}</p>
            {active.driverPhone && <p>{active.driverPhone}</p>}
            {(active.driverName || active.driverPhone) && <div className={ride.contactActions}>
              {active.driverPhone && <button onClick={() => openDriverAction("driver-call", active)}><Phone size={16}/>Call driver</button>}
              <button onClick={() => openDriverAction("driver-message", active)}><MessageCircle size={16}/>Message driver</button>
            </div>}
          </section>
        </div>
      </div>
      {driverContactSheet&&<div className="driver-sheet-backdrop" onClick={()=>setDriverContactSheet(null)}><section className="driver-contact-sheet" role="dialog" aria-modal="true" aria-labelledby="driver-contact-title" onClick={event=>event.stopPropagation()}><span className="driver-sheet-handle"/><span className={`driver-contact-avatar ${driverContactSheet==="message"?"message":""}`}>{driverContactSheet==="call"?<Phone/>:<CommentDotsIcon/>}</span><h2 id="driver-contact-title">{driverContactSheet==="call"?"Call Driver":"Message Driver"}</h2><p>{driverContactSheet==="call"?`Do you want to call ${active.driverName||"your driver"}?`:`Choose how you want to message ${active.driverName||"your driver"}.`}</p>{driverContactSheet==="call"?<>{active.driverPhone?<a className="button primary full driver-contact-cta" href={`tel:${active.driverPhone}`}><Phone/> Call {active.driverPhone}</a>:<button className="button primary full driver-contact-cta" disabled><Phone/> Available after assignment</button>}<button className="button ghost full" onClick={()=>setDriverContactSheet(null)}>Cancel</button></>:<><div className="driver-message-options"><a className={active.driverPhone?"":"disabled"} href={active.driverPhone?`https://wa.me/${active.driverPhone.replace(/\D/g,"")}?text=${encodeURIComponent(`Hi, I’m contacting you about Airlane booking ${active.id}.`)}`:undefined} aria-disabled={!active.driverPhone} onClick={event=>{if(!active.driverPhone){event.preventDefault();setToast("Driver contact is shared after assignment.")}}}><WhatsAppMark className="whatsapp-icon"/><span><b>Chat on WhatsApp</b><small>{active.driverPhone?"Open WhatsApp with your driver":"Available after driver assignment"}</small></span><ChevronRight/></a>{active.driverPhone&&<a href={"sms:"+active.driverPhone}><CommentDotsIcon/><span><b>Send a text message</b><small>Open your messaging app</small></span><ChevronRight/></a>}</div><button className="button ghost full" onClick={()=>setDriverContactSheet(null)}>Cancel</button></>}</section></div>}
    </section>}
    {screen==="bookings"&&<section className="bookings-screen"><h1 className="page-title">My Bookings</h1>{bookingAccountControl}<div className="segmented booking-tabs"><button className={tab==="upcoming"?"selected":""} onClick={()=>setTab("upcoming")}>Upcoming</button><button className={tab==="completed"?"selected":""} onClick={()=>setTab("completed")}>Completed</button><button className={tab==="cancelled"?"selected":""} onClick={()=>setTab("cancelled")}>Cancelled</button></div>{bookingCards.length?bookingCards:<div className="empty-state"><span className="empty-icon"><Plane size={30}/></span><b>No {tab} bookings</b><p>Your rides will appear here.</p>{tab==="upcoming"&&<button className="button primary" onClick={()=>openBooking("Airport Pickup")}>Book a Ride</button>}<button className="link-button" onClick={()=>setScreen("lookup")}>Find a booking by Order ID</button></div>}</section>}
    {screen==="profile"&&<section className="profile-screen">
      <header className="profile-header">
        <h1>Profile</h1>
        {!session.account&&!session.required&&!profileLoggedOut && <button className={`profile-logout ${logoutPulse ? "logout-pulse" : ""}`} onClick={() => setLogoutConfirm(true)}><LogOut size={17}/> Log out</button>}
      </header>
      <PassengerAccount key={session.account?.id||"guest"} session={session} onChange={applySession}/>
      {!session.account&&!session.required&&<button className="profile-person" onClick={openProfileEditor} aria-label="Edit profile">
        <span className="profile-person-avatar">{!profileLoggedOut && profileAvatar ? <img src={profileAvatar} alt=""/> : <UserRound/>}</span>
        <span><b>{visibleProfileName}</b><small>{visibleProfilePhone}</small></span>
        <span className="profile-edit-label">Edit profile <ChevronRight size={16}/></span>
      </button>}
      <nav className="profile-group" aria-label="Profile settings">
        <button onClick={() => setScreen("saved-locations")}><MapPin/><span>Saved Locations</span><ChevronRight/></button>
        <button onClick={() => setScreen("payments")}><CreditCard/><span>Payment Methods</span><ChevronRight/></button>
        <button onClick={() => setScreen("preferences")}><SlidersHorizontal/><span>Ride Preferences</span><ChevronRight/></button>
        <button onClick={() => { setSupportOrigin("profile"); setScreen("support"); }}><CircleHelp/><span>Help &amp; Support</span><ChevronRight/></button>
      </nav>
      {profileEditorOpen&&<div className="profile-modal-backdrop" onClick={()=>setProfileEditorOpen(false)}><section className="profile-modal" role="dialog" aria-modal="true" aria-labelledby="edit-profile-title" onClick={e=>e.stopPropagation()}><button className="profile-modal-close" aria-label="Close profile editor" onClick={()=>setProfileEditorOpen(false)}><X/></button><h2 id="edit-profile-title">Edit Profile</h2><div className="profile-upload-wrap"><span className="profile-person-avatar">{editAvatar?<img src={editAvatar} alt="Selected profile"/>:<UserRound/>}</span><button onClick={()=>profileFileInput.current?.click()}><Plus size={14}/> Upload photo</button><input ref={profileFileInput} type="file" accept="image/*" hidden onChange={e=>handleProfileImage(e.target.files?.[0])}/></div><label className="profile-modal-field">Full name<input type="text" autoComplete="name" value={editName} onChange={e=>setEditName(e.target.value)} placeholder="Your full name"/></label><label className="profile-modal-field">Mobile number<span className="profile-phone-field"><b>+91</b><input type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={editPhone} onChange={e=>setEditPhone(e.target.value.replace(/\D/g,"").slice(0,10))} placeholder="10-digit mobile number"/></span></label><button className="button primary full" onClick={saveProfile}>Save Profile</button></section></div>}{logoutConfirm&&<div className="profile-modal-backdrop" onClick={()=>!logoutPulse&&setLogoutConfirm(false)}><section className="logout-modal" role="alertdialog" aria-modal="true" aria-labelledby="logout-title" onClick={e=>e.stopPropagation()}><span className="logout-modal-icon"><LogOut/></span><h2 id="logout-title">Log out?</h2><p>You’ll return to guest mode. Your bookings will stay saved on this device.</p><div><button className="button ghost" disabled={logoutPulse} onClick={()=>setLogoutConfirm(false)}>Cancel</button><button className={`button primary ${logoutPulse?"logout-pulse":""}`} disabled={logoutPulse} onClick={performLogout}>{logoutPulse?<LoaderCircle className="spin"/>:"Log Out"}</button></div></section></div>}</section>}
    {screen==="saved-locations"&&<section className="profile-subpage saved-locations-screen"><PageHeader title="Saved Locations" onBack={()=>setScreen("profile")}/><div className="saved-location-list">{!savedLocations.length && !addingLocation && <p className="saved-location-empty"><MapPin size={22} aria-hidden="true"/>No saved locations yet.</p>}{savedLocations.map((item,index)=><article className="saved-location-item" key={item.id}><span className="saved-location-icon">{index===0?<House/>:index===1?<BriefcaseBusiness/>:<Plane/>}</span><span className="saved-location-copy"><b>{item.label}</b><small>{item.address}</small></span><button className="icon-button" aria-label={`Remove ${item.label}`} onClick={()=>removeSavedLocation(item.id)}><X size={18}/></button></article>)}</div>{addingLocation&&<div className="profile-form-card"><label>Location name<select value={locationLabel} onChange={e=>setLocationLabel(e.target.value)}><option>Home</option><option>Work</option><option>Other</option></select></label><LocationField label="Address" icon={<MapPin/>} placeholder="Search a Bengaluru address or landmark" value={locationAddress} onChange={setLocationAddress} className="saved-location-search"/><div><button className="button primary" onClick={addSavedLocation}>Save Location</button><button className="link-button" onClick={()=>setAddingLocation(false)}>Cancel</button></div></div>}{!addingLocation && <button className="button soft add-location-button" onClick={()=>setAddingLocation(true)}><Plus size={18}/> Add New Location</button>}</section>}
    {screen==="payments"&&<section className="profile-subpage"><PageHeader title="Payment Methods" onBack={()=>setScreen("profile")}/><div className="payment-empty"><span><CreditCard/></span><h2>Online payments are unavailable</h2><div className="payment-note"><LockKeyhole/><span>No card or payment details are collected by this app.</span></div></div></section>}
    {screen==="preferences"&&<section className="profile-subpage"><PageHeader title="Ride Preferences" onBack={()=>setScreen("profile")}/><div className="preference-group">
      <PreferenceSelect label="Preferred Vehicle" icon={<CarFront/>} value={preferredVehicle} options={vehicleOrder} onChange={value => savePreferences({vehicle: value as Vehicle})}/>
      <PreferenceSelect label="Default Passenger Count" icon={<Users/>} value={passengerCount} options={passengerOptions} onChange={value => savePreferences({passengers: value})}/>
      <PreferenceSelect label="Default Luggage Count" icon={<BriefcaseBusiness/>} value={luggageCount} options={luggageOptions} onChange={value => savePreferences({luggage: value})}/>
    </div><div className="preference-group preference-toggles"><button className="preference-row" role="switch" aria-checked={bookingUpdates} onClick={()=>savePreferences({bookingUpdates:!bookingUpdates})}><Bell/><span><b>Booking Updates</b><small>Notification preference</small></span><i className={`toggle-switch ${bookingUpdates?"on":""}`}/></button><button className="preference-row" role="switch" aria-checked={locationAccess} onClick={()=>savePreferences({locationAccess:!locationAccess})}><Navigation/><span><b>Location Access</b><small>Use location for quicker booking</small></span><i className={`toggle-switch ${locationAccess?"on":""}`}/></button></div><p className="preference-note">{session.account?"Saved to your passenger account.":"Saved on this device."} Essential booking and driver updates use your booking email.</p></section>}
    {screen==="contact"&&<><PageHeader title="Contact" onBack={()=>setScreen("home")}/><ContactPage support={config} whatsappMark={<WhatsAppMark/>} onLookup={()=>setScreen("lookup")}/></>}
    {screen==="support"&&<section className="profile-subpage support-screen"><PageHeader title="Help & Support" onBack={()=>setScreen(supportOrigin)}/><div className="support-options"><a href={`https://wa.me/${config.whatsapp}`} target="_blank" rel="noreferrer"><WhatsAppMark className="whatsapp-icon"/><span>Chat on WhatsApp</span><ChevronRight/></a><a href={`tel:${config.supportPhone.replace(/\s/g,"")}`}><Phone/><span>Call Us</span><ChevronRight/></a><a href={`mailto:${config.supportEmail}`}><EmailMark/><span>Email Support</span><ChevronRight/></a></div><h2 id="faqs" className="support-section-title">Frequently Asked Questions</h2><div className="support-faq-list">{faqItems.map((faq,index)=><div className="support-faq" key={faq.question}><button aria-expanded={openFaq===`faq${index}`} onClick={()=>setOpenFaq(openFaq===`faq${index}`?"":`faq${index}`)}><span>{faq.question}</span><ChevronDown aria-hidden="true" className={openFaq===`faq${index}`?"faq-open":""}/></button>{openFaq===`faq${index}`&&<p className="faq-answer">{faq.answer}</p>}</div>)}</div></section>}
    {screen==="profile-about"&&<section className="profile-subpage about-app"><PageHeader title="About Airlane" onBack={()=>setScreen("profile")}/><div className="about-brand"><Brand/><span>Your Airport Travel Partner</span></div><section className="about-intro"><span className="about-kicker">AIRPORT PICKUP &amp; DROP</span><h2>Every airport journey, made clearer.</h2><p>Plan an airport pickup or drop, choose a vehicle, and review an estimated fare before confirming your ride.</p></section><div className="about-highlights"><article><span><Plane/></span><div><b>Made for airport trips</b><small>Set your airport, destination, date and pickup time in one booking flow.</small></div></article><article><span><Check/></span><div><b>Know the estimate first</b><small>Review the estimated fare before you confirm. No online payment is collected in the app.</small></div></article><article><span><Headphones/></span><div><b>Help when you need it</b><small>Reach Airlane by WhatsApp, phone or email for booking support.</small></div></article></div><div className="about-links"><button onClick={()=>setScreen("terms")}><FileText/><span>Terms &amp; Conditions</span><ChevronRight/></button><button onClick={()=>setScreen("privacy")}><ShieldCheck/><span>Privacy Policy</span><ChevronRight/></button><div><Info/><span>App Version</span><b>v1.0.0</b></div></div></section>}
    {screen === "details" && active && <section className={ride.page}>
      <header className={ride.header}>
        <button className="icon-button" aria-label="Go back" onClick={back}><ArrowLeft/></button>
        <h1>Booking Details</h1>
        <button className="icon-button" aria-label="Delete booking" onClick={() => setDeleteConfirm(true)}><Trash2/></button>
      </header>
      <div className={ride.columns}>
        <div className={ride.card}>
          <div className={ride.order}>
            <BookingReference id={active.id} copied={copiedId === active.id} onCopy={() => copyReference(active.id)}/>
            <span className={ride.badge} data-status={active.status}>{active.status === "Confirmed" ? "Upcoming" : active.status}</span>
          </div>
          <BookedJourney booking={active} connected/>
          {!isClosedBooking && <button className={ride.detailsLink} onClick={() => openTrack(active)}>Track ride <ArrowRight size={17}/></button>}
        </div>
        <div className={ride.card}>
          <h2>Vehicle &amp; fare</h2>
          <BookedVehicle booking={active}/>
          <div className={receipt.breakdown}><FareEstimateRows fare={active.fare} estimatedGstPercent={active.taxPercent}/></div>
          <p className={ride.note}>No online payment is collected.</p>
          {(active.driverName || active.driverPhone) && <section className={ride.driver} aria-label="Driver details">
            <h3>Your driver</h3>
            {active.driverName && <p>{active.driverName}</p>}
            {active.driverPhone && <a href={`tel:${active.driverPhone}`}>{active.driverPhone}</a>}
          </section>}
          {!isClosedBooking && session.account && <form onSubmit={async e=>{e.preventDefault();setRequestingCancel(true);try{const data=await accountRequest("cancellation-request",{id:active.id,reason:cancelReason});setToast("Cancellation requested. Case "+data.reference);setCancelReason("");}catch(e){setToast(e instanceof Error?e.message:"Please try again.");}finally{setRequestingCancel(false);}}}><label>Reason for cancellation<input required minLength={3} maxLength={500} value={cancelReason} onChange={e=>setCancelReason(e.target.value)}/></label><button disabled={requestingCancel} className={ride.cancel}>Request cancellation</button></form>}
          {!isClosedBooking && !session.account && <a className={ride.cancel} href={`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(`Hi Airlane, I would like to request cancellation of booking ${active.id}.`)}`} target="_blank" rel="noreferrer"><WhatsAppMark className={ride.contactMark}/>Request cancellation</a>}
        </div>
      </div>
      {deleteConfirm&&<div className="profile-modal-backdrop" onClick={()=>!deletingBooking&&setDeleteConfirm(false)}><section className="logout-modal booking-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-booking-title" onClick={e=>e.stopPropagation()}><span className={`logout-modal-icon ${isClosedBooking?"delete-ready":"delete-pending"}`}>{isClosedBooking?<Trash2/>:<CalendarDays/>}</span><h2 id="delete-booking-title">{isClosedBooking?"Delete this booking?":"Booking is still active"}</h2><p>{isClosedBooking?"This booking will be removed from your history. This action cannot be undone.":"Cancel first. You can delete it after Airlane confirms."}</p><div><button className="button ghost" disabled={deletingBooking} onClick={()=>setDeleteConfirm(false)}>Keep Booking</button>{isClosedBooking?<button className="button primary" disabled={deletingBooking} onClick={deleteActiveBooking}>{deletingBooking?<LoaderCircle className="spin"/>:"Delete Booking"}</button>:<a className="button primary" href={`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(`Hi Airlane, I would like to request cancellation of booking ${active.id}.`)}`} target="_blank" rel="noreferrer" onClick={()=>setDeleteConfirm(false)}><WhatsAppMark className={ride.contactMark}/>Request cancellation</a>}</div></section></div>}
    </section>}
  </main>;

  return <LocationDirectory.Provider value={config.routes}>
    {!standaloneScreens.has(screen) && <div className="mobile-app"><div className="app-shell">{flowContent()}{!["success","booking","vehicle","fare","review","lookup","saved-locations","payments","preferences","support","contact","about","profile-about","terms","privacy","driver-call","driver-message","driver-chat"].includes(screen)&&<nav className="bottom-nav"><button className={screen==="home"?"active":""} onClick={()=>setScreen("home")}><House/><small>Home</small></button><button className={screen==="bookings"||screen==="details"||screen==="track"?"active":""} onClick={()=>setScreen("bookings")}><CalendarDays/><small>My Bookings</small></button><button className={screen==="profile"?"active":""} onClick={()=>setScreen("profile")}><UserRound/><small>Profile</small></button></nav>}</div></div>}
    <DesktopSite screen={screen} config={config} onBook={openDesktopBooking} onNavigate={navigateDesktop} onLookup={()=>setScreen("lookup")}>
      {screen === "bookings" ? (
        <DesktopBookings accountControl={bookingAccountControl} active={tab} onChange={setTab}
          counts={session.account?historyCounts:{ upcoming: upcoming.length, completed: completedDisplay.length, cancelled: cancelledDisplay.length }}
          onBook={() => openDesktopBooking()} onLookup={() => setScreen("lookup")}>
          {bookingCards}
        </DesktopBookings>
      ) : screen === "privacy" || screen === "terms" ? (
        <LegalDocument copy={copy?.[screen]} kind={screen} email={config.supportEmail}
          onBack={() => setScreen(window.history.state?.fromScreen === "profile-about" ? "profile-about" : "about")}/>
      ) : screen === "about" ? <AboutPage copy={copy?.about} company={config}/> : screen === "faqs" ? <FaqContent items={faqItems} title={copy?.faqs?.title}/> : lookupPage || (screen!=="home"&&screen!=="contact"?<div className="desktop-flow-layout"><div className="desktop-flow-main">{flowContent()}</div></div>:null)}
    </DesktopSite>
    {desktopBooking && <DesktopBookingDialog airports={airports} draft={desktopBooking} onChange={setDesktopBooking}
      onDismiss={dismissDesktopBooking} onContinue={continueDesktopBooking} />}
    {toast&&<div className="toast">{toast}</div>}
  </LocationDirectory.Provider>;
}

function CommentDotsIcon(){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 11.4a9 9 0 0 1-9.2 8.9 10 10 0 0 1-3.8-.8L2 21l1.3-4.2a8.5 8.5 0 0 1-1.5-5.4 9.1 9.1 0 0 1 9.3-8.9 9.1 9.1 0 0 1 9.9 8.9Z" fill="currentColor"/><circle cx="7.8" cy="11.5" r="1.2" fill="#fff"/><circle cx="12" cy="11.5" r="1.2" fill="#fff"/><circle cx="16.2" cy="11.5" r="1.2" fill="#fff"/></svg>}
function BagIcon(){return <svg className="bag-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 7V5.8a3.5 3.5 0 0 1 7 0V7"/><rect x="4.2" y="7" width="15.6" height="14" rx="2.5"/><path d="M8.4 7v1.6m7.2-1.6v1.6"/></svg>}
function EmailMark(){return <svg className="email-brand-mark" viewBox="0 0 32 32" aria-hidden="true"><path fill="#EA4335" d="M16.58 19.1068 3.89 11.0311A3 3 0 0 1 7.1109 5.97l9.31 5.9243 8.3591-5.8515a3 3 0 0 1 3.44 4.9151Z"/><path fill="#00AC47" d="M25.5 5.5h4v18a3 3 0 0 1-3 3 3 3 0 0 1-3-3V7.5a2 2 0 0 1 2-2Z" transform="rotate(180 26.5 16)"/><path fill="#FFBA00" d="M29.4562 8.0656c-.0088-.06-.0081-.1213-.0206-.1812a2.9 2.9 0 0 0-.0823-.2652 3 3 0 0 0-.0958-.2993c-.02-.0475-.0508-.0892-.0735-.1354a3 3 0 0 0-.2154-.3845c-.04-.0581-.09-.1076-.1342-.1626a3 3 0 0 0-.2455-.2849 2.9 2.9 0 0 0-.2146-.1771 3 3 0 0 0-.24-.1857c-.0793-.0518-.1661-.0917-.25-.1359-.0884-.0461-.175-.0963-.267-.1331-.0889-.0358-.1837-.0586-.2766-.0859s-.1853-.06-.2807-.0777a3 3 0 0 0-.357-.036c-.0759-.0053-.1511-.0186-.2273-.018a3 3 0 0 0-.4219.0425c-.0563.0084-.113.0077-.1689.0193A3 3 0 0 0 23.5 8.5v5.762l4.72-3.3043a2.9 2.9 0 0 0 1.236-2.8921Z"/><path fill="#4285F4" d="M5.5 5.5a3 3 0 0 1 3 3v18h-4a2 2 0 0 1-2-2v-16a3 3 0 0 1 3-3Z"/><path fill="#C52228" d="M2.5439 8.0656c.0088-.06.0081-.1213.0206-.1812.0192-.0918.0549-.1766.0823-.2652a2.9 2.9 0 0 1 .0958-.2993c.02-.0475.0508-.0892.0736-.1354a3 3 0 0 1 .2154-.3845c.04-.0581.09-.1076.1342-.1626a3 3 0 0 1 .2454-.2849c.0665-.0647.1423-.1188.2147-.1771a3 3 0 0 1 .24-.1857c.0793-.0518.1661-.0917.25-.1359a3 3 0 0 1 .267-.1331c.089-.0358.1838-.0586.2766-.0859s.1853-.06.2807-.0777a3 3 0 0 1 .357-.036c.076-.0053.1511-.0186.2273-.018a3 3 0 0 1 .4219.0425c.0563.0084.113.0077.169.0193a3 3 0 0 1 1.0845.4765A3 3 0 0 1 8.5 8.5v5.762l-4.72-3.3041a2.9 2.9 0 0 1-1.2361-2.8923Z"/></svg>}
function HomeHeader({onNotifications}:{onNotifications:()=>void}){return <header className="home-header"><Brand priority/><button className="home-notifications" aria-label="Notifications" onClick={onNotifications}><Bell size={22}/></button></header>}
function Header({onSupport=()=>{}}:{onSupport?:()=>void}){return <header className="header"><Brand priority/><button className="icon-button" aria-label="Support" onClick={onSupport}><CircleHelp size={20}/></button></header>}
function PageHeader({title,onBack}:{title:string;onBack:()=>void}){return <header className="header page-header"><button className="icon-button back-button" aria-label="Go back" onClick={onBack}><ArrowLeft/></button><h1>{title}</h1><span className="spacer"/></header>}

type DesktopSiteProps = {
  screen: string;
  config: Config;
  onBook: (trip?: TripType) => void;
  onNavigate: (target: string) => void;
  onLookup: () => void;
  children: React.ReactNode;
};

function DesktopSite({screen, config, onBook, onNavigate, onLookup, children}: DesktopSiteProps) {
  const navLink = (id: string, label: string, icon?: React.ReactNode) => (
    <a href={screenPaths[id]} className={screen === id ? "active" : undefined}
      aria-label={icon ? label : undefined} title={icon ? label : undefined}
      aria-current={screen === id ? "page" : undefined}
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        onNavigate(id);
      }}>{icon || label}</a>
  );
  return <div className={standaloneScreens.has(screen) ? "desktop-site standalone-screen" : "desktop-site"} data-screen={screen}>
    <header className="desktop-header"><div className="desktop-header-inner"><a href="#home" className="desktop-brand" aria-label="Airlane home" onClick={e=>{e.preventDefault();onNavigate("home")}}><Brand priority/></a><nav className="desktop-nav" aria-label="Main navigation">
        {navLink("home","Home")}{navLink("bookings","My Bookings")}{navLink("about","About Us")}{navLink("contact","Contact Us")}
      </nav>
      <div className="desktop-header-actions">
        {navLink("profile", "Profile", <UserRound size={20} aria-hidden="true"/>)}
        <button className="button primary desktop-header-cta" aria-haspopup="dialog" onClick={() => onBook()}>Book Now <ArrowRight size={16}/></button>
      </div>
    </div></header>
    {screen==="bookings" || standaloneScreens.has(screen) ? children :screen==="contact"?<main><ContactPage support={config} whatsappMark={<WhatsAppMark/>} onLookup={onLookup}/></main>:screen!=="home"?<section className={`desktop-flow-wrap desktop-page-${screen}${profilePages.has(screen) ? " desktop-profile-pages" : ""}`}>{children}</section>:<>
      <main>
        <ManagedCopy copy={config.website?.copy.banner}/>
        <section className={heroStyles.hero} id="home" data-nav-section="home">
          <h1>{config.website?.copy.home?.title || "From doorstep to takeoff"}</h1>
          <p>{config.website?.copy.home?.body || "Choose your car and pickup time for a ride to or from Bengaluru Airport"}</p><ManagedMedia copy={config.website?.copy.home}/>
        </section>
        <DesktopHomeSections website={config.website}/>
      </main>
    </>}
  </div>;
}

function bookingForTrip(draft: Draft, tripType: TripType): Draft {
  if (draft.tripType === tripType) return draft;
  return { ...draft, tripType, pickup: draft.drop, drop: draft.pickup, flight: "" };
}

const pickupHours = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
const pickupMinutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));

function TimeSelect({ name, label, placeholder, options, initialValue }: {
  name: string; label: string; placeholder: string; options: string[]; initialValue: string;
}) {
  return (
    <span className={heroStyles.timePart}>
      <select name={name} aria-label={label} required defaultValue={initialValue}>
        <option value="" disabled>{placeholder}</option>
        {options.map(option => <option key={option}>{option}</option>)}
      </select>
    </span>
  );
}

function DesktopBookingDialog({ airports,draft, onChange, onDismiss, onContinue }: {
  draft: Draft;
  airports:string[];
  onChange: (draft: Draft) => void;
  onDismiss: () => void;
  onContinue: (draft: Draft) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const isPickup = draft.tripType === "Airport Pickup";
  const [hour24, minute] = draft.time.split(":");

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const desktop = window.matchMedia("(min-width: 768px)");
    function handleResize() { if (!desktop.matches) onDismiss(); }
    dialog.showModal();
    desktop.addEventListener("change", handleResize);
    window.addEventListener("popstate", onDismiss);
    return () => {
      dialog.close();
      desktop.removeEventListener("change", handleResize);
      window.removeEventListener("popstate", onDismiss);
    };
  }, [onDismiss]);

  function update(changes: Partial<Draft>) {
    setError("");
    onChange({ ...draft, ...changes });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const date = String(fields.get("date") || "");
    const hour = Number(fields.get("hour")) % 12 + (fields.get("period") === "PM" ? 12 : 0);
    const time = `${String(hour).padStart(2, "0")}:${fields.get("minute")}`;
    if (!(isPickup ? draft.drop : draft.pickup).trim()) {
      setError(isPickup ? "Enter your drop location." : "Enter your pickup location.");
      ref.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
      return;
    }
    if (!validTravelSchedule(date, time)) {
      setError("Choose a future pickup date and time.");
      return;
    }
    onContinue({ ...draft, date, time });
  }

  const addressField = (
    <LocationField label={isPickup ? "Drop location" : "Pickup location"} icon={<MapPin/>}
      placeholder={isPickup ? "Enter your drop location" : "Enter your pickup location"}
      value={isPickup ? draft.drop : draft.pickup} onChange={value => update({ [isPickup ? "drop" : "pickup"]: value })}/>
  );

  return (
    <dialog ref={ref} className={heroStyles.dialog} aria-labelledby="desktop-booking-title"
      onCancel={event => { event.preventDefault(); onDismiss(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onDismiss();
      }}>
      <header className={heroStyles.dialogHeader}>
        <h2 id="desktop-booking-title">Book an airport ride</h2>
        <button type="button" className={heroStyles.close} aria-label="Close booking form" onClick={onDismiss}><X size={20}/></button>
      </header>
      <form className={heroStyles.form} onSubmit={submit}>
        <div className={heroStyles.types} role="group" aria-label="Trip type">
          {(["Airport Pickup", "Airport Drop"] as const).map(type => (
            <button type="button" key={type} aria-pressed={draft.tripType === type}
              onClick={() => update(bookingForTrip(draft, type))}>
              {type === "Airport Pickup" ? <Plane size={18}/> : <Navigation size={18}/>} {type}
            </button>
          ))}
        </div>
        {!isPickup && addressField}
        <label className={heroStyles.field}>
          <span>Airport terminal</span>
          <span className={heroStyles.control}><Plane size={17} aria-hidden="true"/>
            <select value={draft.airport} required onChange={event => update({
              airport: event.target.value, [isPickup ? "pickup" : "drop"]: event.target.value,
            })}>
              {airports.map(airport => <option key={airport} value={airport}>{airport}</option>)}
            </select>
          </span>
        </label>
        {isPickup && addressField}
        <div className={heroStyles.schedule}>
          <label className={heroStyles.field}><span>Pickup date</span>
            <input required name="date" type="date" min={dateMin()} defaultValue={draft.date} onInput={() => setError("")}/>
          </label>
          <fieldset className={heroStyles.timeField} onChange={() => setError("")}>
            <legend>Pickup time</legend>
            <div className={heroStyles.timeParts}>
              <TimeSelect name="hour" label="Pickup hour" placeholder="Hour" options={pickupHours}
                initialValue={hour24 ? String(Number(hour24) % 12 || 12).padStart(2, "0") : ""}/>
              <TimeSelect name="minute" label="Pickup minute" placeholder="Min" options={pickupMinutes} initialValue={minute ?? ""}/>
              <TimeSelect name="period" label="AM or PM" placeholder="AM/PM" options={["AM", "PM"]}
                initialValue={hour24 ? (Number(hour24) < 12 ? "AM" : "PM") : ""}/>
            </div>
          </fieldset>
        </div>
        <InlineError error={error}/>
        <button type="submit" className={heroStyles.submit}>Find Rides <ArrowRight size={18}/></button>
      </form>
    </dialog>
  );
}

function Progress({step}:{step:number}){return <div className="progress">{[1,2,3].map(n=><i className={n<=step?"done":""} key={n}/>)}</div>}
function isStrayFourCompletion(previous:string,next:string){
  return /^[a-z]$/i.test(previous.trim())&&/^[a-z]4$/i.test(next.trim());
}

const LocationDirectory=createContext<ServiceRoute[]|undefined>(undefined);
function LocationField({label,icon,placeholder,value,onChange,className=""}:{label:string;icon:React.ReactNode;placeholder:string;value:string;onChange:(value:string)=>void;className?:string}){
  const inputId=useId(),listId=`${inputId}-suggestions`;
  const [suggestions,setSuggestions]=useState<string[]>([]),[open,setOpen]=useState(false),[loading,setLoading]=useState(false),[searchError,setSearchError]=useState(false);
  const selectedPlace=useRef("");
  const directory=useContext(LocationDirectory);
  useEffect(()=>{
    const input=document.getElementById(inputId);
    if(!input||input.getClientRects().length===0)return;
    const query=value.trim();
    if(query.length<1||query===selectedPlace.current){if(query===selectedPlace.current)selectedPlace.current="";setSuggestions([]);setLoading(false);setSearchError(false);return}
    const controller=new AbortController();
    const local=Array.from(new Set((directory||[]).map(r=>r.location).filter(name=>name.toLowerCase().includes(query.toLowerCase())))).slice(0,6);
    setLoading(true);setSearchError(false);setSuggestions(local);
    const timer=window.setTimeout(async()=>{
      try{
        // Keep address and landmark suggestions within the Bengaluru service area.
        const params=new URLSearchParams({q:query,lat:"12.9716",lon:"77.5946",zoom:"13",limit:"30",lang:"en",countrycode:"IN",bbox:"77.35,12.75,77.85,13.15"});
        const response=await fetch(`https://photon.komoot.io/api/?${params}`,{signal:controller.signal});
        if(!response.ok)throw new Error("Location search unavailable");
        const data=await response.json() as {features?:Array<{properties?:Record<string,string|undefined>}>};
        const normalize=(part:string)=>part.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
        const normalizedQuery=normalize(query);
        // Some geocoders return businesses whose names begin with short
        // alphanumeric codes (for example, “G4S security agency”). Those are
        // noisy matches for a single-letter place search and can look like
        // the keyboard changed the query. Exclude code-prefixed place names.
        const codePrefixed=/^[a-z]\s*\d+[a-z0-9]*(?:\b|$)/i;
        const results=(data.features||[]).flatMap(({properties={}})=>{
          const name=properties.name?.trim()||"";
          const street=properties.street?.trim()||"";
          const road=[properties.housenumber,street].filter(Boolean).join(" ");
          const locality=(properties.district||properties.city||properties.county||"").trim();
          // Treat the query as a prefix of a real place name, road or locality.
          // This avoids Photon returning short codes (for example, “S4”) for
          // a one-letter query like “S”.
          const candidates=[name,locality,street,road].filter(part=>
            part.length>=3&&normalize(part).startsWith(normalizedQuery)&&!codePrefixed.test(part)
          );
          const title=candidates[0];
          if(!title)return [];
          const context=[road,locality,properties.state||""]
            .map(part=>part.trim()).filter(part=>part&&normalize(part)!==normalize(title));
          const label=[...new Set([title,...context])].join(", ");
          const rank=name&&normalize(name).startsWith(normalizedQuery)?0:
            locality&&normalize(locality).startsWith(normalizedQuery)?1:2;
          return [{label,rank}];
        });
        const places=[...new Map(results.sort((a,b)=>a.rank-b.rank).map(result=>[result.label,result.label])).values()];
        setSuggestions(Array.from(new Set([...local,...places])).slice(0,8));
      }catch(error){if(!(error instanceof DOMException&&error.name==="AbortError")){setSuggestions(local);setSearchError(!local.length)}}
      finally{if(!controller.signal.aborted)setLoading(false)}
    },350);
    return()=>{window.clearTimeout(timer);controller.abort()};
  },[inputId,value,directory]);
  function choose(place:string){selectedPlace.current=place;onChange(place);setOpen(false);setSuggestions([])}
  return <div className={`field location-field ${className}`}><label htmlFor={inputId}>{label}</label><div className="input-wrap"><i>{icon}</i><input id={inputId} type="search" inputMode="search" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done" placeholder={placeholder} value={value} role="combobox" aria-autocomplete="list" aria-expanded={open&&(suggestions.length>0||loading||searchError)} aria-controls={listId} onFocus={()=>{if(value.trim().length>=1)setOpen(true)}} onBlur={e=>{if(!e.currentTarget.parentElement?.parentElement?.contains(e.relatedTarget as Node|null))window.setTimeout(()=>setOpen(false),180)}} onChange={e=>{const next=e.currentTarget.value;if(isStrayFourCompletion(value,next)){e.currentTarget.value=value;return}onChange(next);setOpen(true)}} onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="s"){e.preventDefault();e.stopPropagation()}if(e.key==="Escape"&&open&&value.trim()){e.preventDefault();setOpen(false)}if(e.key==="ArrowDown"&&open){e.preventDefault();document.querySelector<HTMLButtonElement>(`#${CSS.escape(listId)} button`)?.focus()}if(e.key==="Enter"&&open&&suggestions[0]){e.preventDefault();choose(suggestions[0])}}}/></div>{open&&value.trim().length>=1&&<div className="location-suggestions" id={listId} role="listbox">{loading?<div className="location-message">Searching locations…</div>:searchError?<div className="location-message">Search is unavailable right now. You can still enter the address.</div>:suggestions.length?suggestions.map((place,index)=><button type="button" role="option" key={`${place}-${index}`} onPointerDown={e=>{e.preventDefault();choose(place)}} onClick={e=>{if(e.detail===0)choose(place)}}><MapPin size={15}/><span>{place}</span></button>):<div className="location-message">No matches yet. You can still enter the address.</div>}<small>Location data © OpenStreetMap contributors</small></div>}</div>
}
function Field({label,icon,placeholder="",value,onChange,type="text",min,prefix,inputMode,maxLength,autoComplete,required=false}:{label:string;icon:React.ReactNode;placeholder?:string;value:string;onChange:(value:string)=>void;type?:string;min?:string;prefix?:string;inputMode?:"numeric"|"text"|"tel";maxLength?:number;autoComplete?:string;required?:boolean}){return <label className="field"><span>{label}</span><span className={`input-wrap ${prefix?"has-prefix":""}`}><i>{icon}</i>{prefix&&<b className="input-prefix">{prefix}</b>}<input type={type} min={min} required={required} inputMode={inputMode} maxLength={maxLength} autoComplete={autoComplete} placeholder={placeholder} value={value} onChange={e=>onChange(e.target.value)}/></span></label>}
function InlineError({error}:{error:string}){return error?<p className="error-message" role="alert">{error}</p>:null}
function TripSummary({booking}:{booking:Pick<Booking,"tripType"|"airport"|"pickup"|"drop"|"date"|"time"|"flight"|"vehicle"|"fare">}){return <div className="summary-card"><SummaryRow icon={<Plane/>} label="Trip type" value={booking.tripType}/><SummaryRow icon={<MapPin/>} label="Airport" value={booking.airport}/><SummaryRow icon={<Navigation/>} label="Pickup" value={booking.pickup}/><SummaryRow icon={<MapPin/>} label="Drop" value={booking.drop}/>{booking.flight&&<SummaryRow icon={<Plane/>} label="Flight number" value={booking.flight}/>}<SummaryRow icon={<CalendarDays/>} label="Date & time" value={`${formatDate(booking.date)} · ${formatTime(booking.time)}`}/><SummaryRow icon={<CarFront/>} label="Vehicle" value={booking.vehicle}/><div className="fare-row"><span>Estimated Fare</span><b>₹{booking.fare.toLocaleString("en-IN")}</b></div></div>}
function SummaryRow({icon,label,value}:{icon:React.ReactNode;label:string;value:string}){return <div className="summary-row"><i>{icon}</i><span><small>{label}</small><b>{value}</b></span></div>}
function BookingLookup({ onBookings, onFound }: { onBookings: () => void; onFound: (booking: Booking) => void }) {
  const [id, setId] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const canSearch = Boolean(id.trim()) && /^[6-9]\d{9}$/.test(phone);
  useEffect(() => () => request.current?.abort(), []);

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSearch || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(id.trim())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: `+91${phone}` }),
        signal: controller.signal,
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Booking not found.");
      if (!controller.signal.aborted) onFound(body.booking);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Booking not found.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <main className={lookupStyles.page}>
      <div className={lookupStyles.content}>
        <a className={lookupStyles.back} href={screenPaths.bookings} onClick={event => {
          if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
          event.preventDefault();
          onBookings();
        }}>
          <ArrowLeft size={17} aria-hidden="true" /> My Bookings
        </a>
        <section className={lookupStyles.card}>
          <h1>Find a Booking</h1>
          <p>Enter your Order ID and the phone number you used to book your ride.</p>
          <form className={lookupStyles.form} onSubmit={lookup} aria-busy={busy}>
            <Field label="Order ID" icon={<Search />} placeholder="ALN-YYYYMMDD-000000" value={id} onChange={setId} required />
            <Field label="Phone number" icon={<Phone />} type="tel" prefix="+91" inputMode="numeric" maxLength={10}
              autoComplete="tel-national" placeholder="10-digit number" value={phone}
              onChange={value => setPhone(value.replace(/\D/g, "").slice(0, 10))} required />
            <InlineError error={error} />
            <button className={lookupStyles.submit} type="submit" disabled={busy || !canSearch}>
              {busy && <LoaderCircle size={18} className="spin" aria-hidden="true" />}
              {busy ? "Finding booking…" : "Find Booking"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
function formatDate(value:string){if(!value)return "";return new Date(`${value}T12:00:00`).toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})}
function formatTime(value:string){if(!value)return "";return new Date(`2000-01-01T${value}`).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"})}
