import SortSelect from "@modules/categories/components/sort-select"
import ViewModeControl from "@modules/categories/components/view-mode-control"
import PageSizeSelect from "@modules/categories/components/page-size-select"

export default function ProductToolbar({
    sortBy,
    limit,
    currentView,
}: {
    sortBy: string
    limit: string
    currentView: "grid" | "list" | "price"
}) {
    return (
        <div className="flex items-center justify-between border-b border-ui-border-base pb-4 mb-6">
            {/* Ось твої 3 кнопки перегляду! */}
            <ViewModeControl currentView={currentView} />

            <div className="flex items-center gap-x-6">
                <SortSelect sortBy={sortBy} />
                <PageSizeSelect limit={limit} />
            </div>
        </div>
    )
}
