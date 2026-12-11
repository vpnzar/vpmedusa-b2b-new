"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import { StrapiCategory } from "@lib/data/strapi"

type Props = {
  categories: StrapiCategory[]
  currentSlug?: string
}

export default function CategorySidebar({ categories, currentSlug = "" }: Props) {
  const params = useParams()
  const countryCode = (params?.countryCode as string) || "ua"
  const [openSlugs, setOpenSlugs] = useState<Set<string>>(new Set([currentSlug]))

  // Будуємо дерево
  const roots = categories.filter((c) => !c.parent && c.slug !== "asfora")
  const byParentSlug: Record<string, StrapiCategory[]> = {}
  for (const c of categories) {
    if (c.parent?.slug) {
      if (!byParentSlug[c.parent.slug]) byParentSlug[c.parent.slug] = []
      byParentSlug[c.parent.slug].push(c)
    }
  }

  const toggle = (slug: string) => {
    setOpenSlugs(prev => {
      const next = new Set(prev)
      next.has(slug) ? next.delete(slug) : next.add(slug)
      return next
    })
  }

  const isActive = (slug: string) => slug === currentSlug

  return (
    <div className="sidebar-widget">
      <h5 className="font-weight-semi-bold text-uppercase tracking-wide text-sm border-b border-gray-200 pb-2 mb-3 text-gray-800">
        Категорії
      </h5>
      <ul className="nav nav-list flex-column">
        {roots.map((root) => {
          const children = byParentSlug[root.slug] || []
          const isOpen = openSlugs.has(root.slug) || children.some(c => isActive(c.slug))
          const hasChildren = children.length > 0

          return (
            <li key={root.slug} className="nav-item">
              <div className="flex items-center justify-between">
                <Link
                  href={`/${countryCode}/catalog/${root.slug}`}
                  className={`nav-link flex-1 py-1.5 px-0 text-sm transition-colors no-underline ${
                    isActive(root.slug)
                      ? "text-[#0155b5] font-semibold"
                      : "text-gray-700 hover:text-[#0155b5]"
                  }`}
                >
                  {root.name}
                </Link>
                {hasChildren && (
                  <button
                    onClick={() => toggle(root.slug)}
                    className="ml-2 text-gray-400 hover:text-[#0155b5] w-5 h-5 flex items-center justify-center text-xs"
                    aria-label="розгорнути"
                  >
                    {isOpen ? "−" : "+"}
                  </button>
                )}
              </div>

              {/* Дочірні категорії — Porto accordion style */}
              {hasChildren && isOpen && (
                <ul className="nav flex-column pl-3 mb-1">
                  {children.map((child) => {
                    const grandchildren = byParentSlug[child.slug] || []
                    const childOpen = openSlugs.has(child.slug) || grandchildren.some(g => isActive(g.slug))

                    return (
                      <li key={child.slug} className="nav-item">
                        <div className="flex items-center justify-between">
                          <Link
                            href={`/${countryCode}/catalog/${child.slug}`}
                            className={`nav-link flex-1 py-1 px-0 text-xs transition-colors no-underline ${
                              isActive(child.slug)
                                ? "text-[#0155b5] font-semibold"
                                : "text-gray-600 hover:text-[#0155b5]"
                            }`}
                          >
                            — {child.name}
                          </Link>
                          {grandchildren.length > 0 && (
                            <button
                              onClick={() => toggle(child.slug)}
                              className="ml-1 text-gray-400 hover:text-[#0155b5] w-4 h-4 flex items-center justify-center text-xs"
                            >
                              {childOpen ? "−" : "+"}
                            </button>
                          )}
                        </div>

                        {grandchildren.length > 0 && childOpen && (
                          <ul className="nav flex-column pl-3">
                            {grandchildren.map((g) => (
                              <li key={g.slug} className="nav-item">
                                <Link
                                  href={`/${countryCode}/catalog/${g.slug}`}
                                  className={`nav-link py-0.5 px-0 text-xs no-underline transition-colors ${
                                    isActive(g.slug)
                                      ? "text-[#0155b5] font-semibold"
                                      : "text-gray-500 hover:text-[#0155b5]"
                                  }`}
                                >
                                  · {g.name}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
