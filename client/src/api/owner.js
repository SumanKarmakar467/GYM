import api from "./api";
export default async function owner(path, method = "get", data) {
  return (await api({ url: "/owner/" + path, method, data })).data;
}
