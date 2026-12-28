import api from "./api";
export default async function trainer(path, method = "get", data) {
  return (await api({ url: "/trainer/" + path, method, data })).data;
}
