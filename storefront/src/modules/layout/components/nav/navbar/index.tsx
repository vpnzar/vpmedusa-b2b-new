import { getStrapiCategories } from "@lib/data/strapi"
import CartButton from "@modules/layout/components/cart-button"
import NavbarClient from "./navbar-client"

// Server component — завантажує категорії, CartButton (async server) і передає в клієнтський Navbar
export default async function Navbar() {
  const categories = await getStrapiCategories()
  return (
    <NavbarClient categories={categories}>
      <CartButton />
    </NavbarClient>
  )
}
