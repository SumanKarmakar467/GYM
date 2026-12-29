import api from "./api";
export default async function customer(path, method = "get", data, signal) {
  return (await api({ url: "/customer/" + path, method, data, signal })).data;
}
