import api from "./api";
export default async function customer(path, method = "get", data) {
  return (await api({ url: "/customer/" + path, method, data })).data;
}
