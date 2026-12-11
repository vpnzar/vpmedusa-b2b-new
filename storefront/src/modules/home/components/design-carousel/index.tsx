"use client"

import { useRef } from "react"
import Link from "next/link"
import Image from "next/image"
import { useParams } from "next/navigation"
import { StrapiCategory } from "@lib/data/strapi"

type DesignCarouselProps = {
  categories: StrapiCategory[]
}

/**
 * DesignCarousel — карусель дизайн-серій розеток і вимикачів.
 * Показує дочірні категорії (серії на кшталт Asfora, Sedna, WL),
 * кожна картка веде на /catalog/{slug}.
 *
 * Фото серії береться з поля "image" категорії в Strapi (Cloudinary URL).
 * Додай фото в адмінці Strapi: Content Manager → Category → відповідна серія → Image.
 * Якщо фото не завантажено — показується заглушка (сіра плашка з іконкою).
 */
const DesignCarousel = ({ categories }: DesignCarouselProps) => {
  const params = useParams()
  const countryCode = (params?.countryCode as string) || "ua"
  const trackRef = useRef<HTMLDivElement>(null)

  const series = categories.filter((c) => !!c.parent)

  const scrollByCards = (direction: 1 | -1) => {
    const track = trackRef.current
    if (!track) return
    const card = track.querySelector<HTMLElement>("[data-card]")
    const cardWidth = card?.offsetWidth ?? 220
    track.scrollBy({ left: direction * (cardWidth + 16), behavior: "smooth" })
  }

  if (series.length === 0) return null

  return (
    <div className="w-full lg:w-3/4 h-[500px] relative rounded-lg overflow-hidden shadow-md border border-gray-100 bg-white flex flex-col">
      <div className="flex items-center justify-between px-6 pt-5 pb-3">
        <h2 className="text-xl md:text-2xl font-extrabold text-slate-900">
          Популярні дизайни розеток і вимикачів
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Попередні"
            onClick={() => scrollByCards(-1)}
            className="w-9 h-9 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 active:scale-95 transition-all"
          >
            <svg width="8" height="14" viewBox="0 0 8 14" fill="none">
              <path d="M7 1L1 7L7 13" stroke="#334155" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Наступні"
            onClick={() => scrollByCards(1)}
            className="w-9 h-9 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 active:scale-95 transition-all"
          >
            <svg width="8" height="14" viewBox="0 0 8 14" fill="none">
              <path d="M1 1L7 7L1 13" stroke="#334155" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex-1 flex gap-4 overflow-x-auto px-6 pb-6 scroll-smooth snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {series.map((s) => (
          <Link
            key={s.slug}
            href={`/${countryCode}/catalog/${s.slug}`}
            data-card
            className="flex-none w-[190px] snap-start rounded-lg overflow-hidden border border-gray-100 hover:shadow-lg transition-shadow bg-gray-50 group"
          >
            <div className="relative w-full h-[240px] bg-gray-100 flex items-center justify-center">
              {s.imageUrl ? (
                <Image
                  src={s.imageUrl}
                  alt={s.name}
                  fill
                  sizes="190px"
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <span className="text-xs text-gray-400 px-4 text-center">
                  Фото серії ще не додано
                </span>
              )}
            </div>
            <div className="px-3 py-3">
              <p className="font-bold text-sm text-slate-900 leading-tight">{s.name}</p>
              {s.parent?.name && (
                <p className="text-xs text-gray-500 mt-0.5">{s.parent.name}</p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

export default DesignCarousel
