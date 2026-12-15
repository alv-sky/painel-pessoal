// Fake data for the Economias screenshots only.
const now = '2026-12-06T12:00:00.000Z'
module.exports = {
  'savings.list': async () => [
    { id: 2, name: 'Reserva de emergência', amountCents: 1250000, notes: 'Nubank, rende 100% do CDI', updatedAt: now },
    { id: 1, name: 'Poupança', amountCents: 430000, notes: '', updatedAt: now },
    { id: 3, name: 'Caixinha viagem', amountCents: 85050, notes: 'Para janeiro', updatedAt: now },
  ],
}
