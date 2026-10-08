import { useQuery } from '@tanstack/react-query'
import { rpgSystemsApi } from '../api/endpoints'

/** Sistemas mudam só por seed: uma busca por sessão do navegador (doc 05 §1.3). */
export function useRpgSystems() {
  return useQuery({ queryKey: ['rpg-systems'], queryFn: rpgSystemsApi.list, staleTime: Infinity })
}
