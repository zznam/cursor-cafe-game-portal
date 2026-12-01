import { connection } from 'next/server'

/** One time reference shared by the server render and the hydrated tool. */
export async function requestTime() {
  await connection()
  return Date.now()
}
