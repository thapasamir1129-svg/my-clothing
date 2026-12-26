// The colours and sizes a seller can choose from.
export const COLORS = {
  Black: '#1d1d1f', White: '#f8f8f6', Grey: '#9a9a98', Beige: '#cdb894', Navy: '#27345c',
  Red: '#a32c38', Green: '#4c6b52', Brown: '#7a5538', Blue: '#6f96bd', Pink: '#d9929f',
}
const CLOTHES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const KIDS = ['2-3Y', '4-5Y', '6-7Y', '8-9Y']
const SHOES = ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45']
export const SIZES = [...CLOTHES, ...KIDS, ...SHOES, 'Free']
export const sizesFor = (category) => (category === 'Shoes' ? SHOES : category === "Kids' Clothing" ? KIDS : ['Bags', 'Accessories'].includes(category) ? ['Free', ...CLOTHES] : [...CLOTHES, 'Free'])
