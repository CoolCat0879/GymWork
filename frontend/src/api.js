const API = import.meta.env.VITE_API_URL || '';
export async function api(path, token, options={}) {
  const response = await fetch(`${API}/api${path}`, {
    ...options,
    headers:{ 'Content-Type':'application/json', ...(token ? {Authorization:`Bearer ${token}`} : {}), ...(options.headers||{}) }
  });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || `Ошибка запроса ${response.status}`);
  return data;
}
