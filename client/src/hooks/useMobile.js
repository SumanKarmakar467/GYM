import {useSyncExternalStore} from "react";
const query = () => window.matchMedia("(max-width:900px)");
function subscribe(update) {
  const media = query();
  media.addEventListener("change",update);
  return () => media.removeEventListener("change",update);
}
export default function useMobile(){
  return useSyncExternalStore(subscribe,()=>query().matches,()=>false);
}
