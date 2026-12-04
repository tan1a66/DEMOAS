// WhatsApp de Casa Näwi: el número sale solo de aquí (los href de index.html son solo un respaldo sin JS)
export const WHATSAPP = '5210000000000'; // número provisional

export const waUrl = (text) => `https://wa.me/${WHATSAPP}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

export const openWa = (text) => window.open(waUrl(text), '_blank', 'noopener');
