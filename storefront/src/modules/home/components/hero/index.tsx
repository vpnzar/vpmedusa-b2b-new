"use client"

import SideMenu from "@modules/layout/components/side-menu"
import DesignCarousel from "@modules/home/components/design-carousel"
import { StrapiCategory } from "@lib/data/strapi"

type HeroProps = {
  categories: StrapiCategory[]
}

const Hero = ({ categories }: HeroProps) => {
  return (
    <div className="content-container flex flex-col lg:flex-row gap-x-6 py-8 bg-white min-h-[550px]">

      {/* Ліва колонка — бічне меню з категоріями Strapi */}
      <aside className="hidden lg:block w-1/4">
        <SideMenu categories={categories} />
      </aside>

      {/* Права колонка — карусель дизайнів розеток і вимикачів (замість банера) */}
      <DesignCarousel categories={categories} />
    </div>
  )
}

export default Hero
