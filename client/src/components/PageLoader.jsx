import Pending from "./Pending";
export default function PageLoader(){
 return document.getElementById("public-preview") ? null : matchMedia("(max-width:900px)").matches ? <div className="gf-splash" role="status"><img src="/icons/icon-96.png" alt="" width="56" height="56"/>GymForge</div> : <Pending label="Loading page"/>;
}
