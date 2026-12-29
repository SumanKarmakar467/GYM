import api from "./api";
export default async function owner(path, method = "get", data, signal) {
  return (await api({ url: "/owner/" + path, method, data, signal })).data;
}
