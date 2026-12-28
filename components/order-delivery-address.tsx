export function OrderDeliveryAddress({ address }: { address: string }) {
  const match = address.match(/ \| Map: (https:\/\/www\.google\.com\/maps\?q=-?[\d.]+,-?[\d.]+)$/);
  if (!match) return <>{address}</>;
  return <>{address.slice(0, match.index)} · <a href={match[1]} target="_blank" rel="noreferrer">Open delivery pin in Google Maps</a></>;
}
