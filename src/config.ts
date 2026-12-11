function urlDaApi(): string {
  const valor = process.env.BLUEPAY_API_URL ?? 'https://bluepay-intranet.com.br';
  return valor.replace(/\/+$/, '');
}

function porta(): number {
  const bruto = Number(process.env.PORT ?? 3001);
  return Number.isInteger(bruto) && bruto > 0 && bruto < 65536 ? bruto : 3001;
}

export const config = {
  get apiUrl(): string {
    return urlDaApi();
  },
  get port(): number {
    return porta();
  },
};
