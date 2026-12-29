import Pending from "./Pending";
export default function PageLoader(){
 return document.getElementById("public-preview") ? null : <Pending label="Loading page"/>;
}
