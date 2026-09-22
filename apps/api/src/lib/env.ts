// Carrega apps/api/.env em dev e nos testes (em produção as variáveis vêm do ambiente).
// Node >= 20.12. Importado antes de qualquer consumidor de process.env.
try {
  process.loadEnvFile?.()
} catch {
  // .env ausente: segue com o ambiente do processo
}
export {}
