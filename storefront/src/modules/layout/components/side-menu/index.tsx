"use client"

import React, { useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { StrapiCategory } from "@lib/data/strapi"

interface SideMenuProps {
  categories: StrapiCategory[]
}

const SideMenu: React.FC<SideMenuProps> = ({ categories }) => {
  const params = useParams()
  const countryCode = (params?.countryCode as string) || "ua"
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null)

  const roots = categories.filter((c) => !c.parent && c.slug !== "asfora")
  const childrenBySlug: Record<string, StrapiCategory[]> = {}
  for (const c of categories) {
    if (c.parent?.slug) {
      if (!childrenBySlug[c.parent.slug]) childrenBySlug[c.parent.slug] = []
      childrenBySlug[c.parent.slug].push(c)
    }
  }

  return (
    <div className="w-full border border-gray-200 rounded-md bg-white shadow-sm overflow-visible font-sans">
      <div className="bg-gray-100 px-5 py-4 border-b">
        <span className="font-bold text-gray-900 uppercase text-sm tracking-tight">КАТАЛОГ ТОВАРІВ</span>
      </div>

      <nav className="flex flex-col">
        <ul className="flex flex-col m-0 p-0 list-none">
          {roots.map((root) => {
            const children = childrenBySlug[root.slug] || []
            const isHovered = hoveredSlug === root.slug

            return (
              <li
                key={root.slug}
                className="group relative border-b last:border-0 border-gray-100 list-none"
                onMouseEnter={() => setHoveredSlug(root.slug)}
                onMouseLeave={() => setHoveredSlug(null)}
              >
                <Link
                  href={`/${countryCode}/catalog/${root.slug}`}
                  className={`relative flex items-center px-5 py-3.5 text-[13px] transition-all font-semibold no-underline ${
                    isHovered ? "bg-[#0155b5] text-white" : "text-gray-700 hover:bg-[#0155b5] hover:text-white"
                  }`}
                >
                  <span className="flex-grow">{root.name}</span>
                  {children.length > 0 && (
                    <svg width="10" height="10" viewBox="0 0 10 10" className="opacity-60">
                      <path d="M3 2l4 3-4 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
                    </svg>
                  )}
                </Link>

                {/* Мегаменю для підкатегорій */}
                {children.length > 0 && isHovered && (
                  <div className="absolute left-full top-0 z-50 ml-[1px] shadow-2xl min-w-[320px] bg-white border border-gray-200 p-5">
                    <h4 className="font-bold text-gray-900 border-b border-gray-100 pb-2 mb-3 uppercase text-[11px] tracking-wider">
                      {root.name}
                    </h4>
                    <ul className="space-y-1 p-0 m-0 list-none">
                      {children.map((child) => (
                        <li key={child.slug} className="list-none">
                          <Link
                            href={`/${countryCode}/catalog/${child.slug}`}
                            className="block text-sm text-gray-600 hover:text-[#0155b5] py-1 no-underline transition-colors"
                          >
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 pt-2 border-t border-gray-100">
                      <Link
                        href={`/${countryCode}/catalog/${root.slug}`}
                        className="text-[10px] text-gray-400 hover:text-[#0155b5] uppercase font-bold tracking-wider no-underline"
                      >
                        ПЕРЕГЛЯНУТИ ВСЕ →
                      </Link>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}

export default SideMenu
