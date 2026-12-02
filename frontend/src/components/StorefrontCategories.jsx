import { ArrowLeft, ArrowRight, Grid2X2, Search, ShoppingBag } from "lucide-react";
import { useState } from "react";
import "../styles/storefront-categories.css";

function CategoryArtwork({ url }) {
  const [failedUrl, setFailedUrl] = useState(null);
  return (
    <div className="storefrontCategoryArtwork" aria-hidden="true">
      {url && url !== failedUrl
        ? <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} />
        : <Grid2X2 size={34} />}
    </div>
  );
}

export default function StorefrontCategories({ categories, cartCount, onBack, onSearch, onCart, onCategory }) {
  return (
    <main className="storefrontCategoriesPage">
      <header className="storefrontCategoriesHeader">
        <button type="button" onClick={onBack} aria-label="Back"><ArrowLeft /></button>
        <h1>Categories</h1>
        <button type="button" onClick={onSearch} aria-label="Search"><Search /></button>
        <button type="button" onClick={onCart} aria-label={cartCount ? `Cart, ${cartCount} items` : "Cart"}>
          <ShoppingBag />
          {cartCount > 0 && <span aria-hidden="true">{cartCount}</span>}
        </button>
      </header>
      {categories.length ? (
        <div className="storefrontCategoriesGrid">
          {categories.map((category) => (
            <button className="storefrontCategoryCard" type="button" key={category._id} onClick={() => onCategory(category)}>
              <CategoryArtwork url={category.imageUrl} />
              <span className="storefrontCategoryCaption">
                <span>{category.name}</span>
                <span className="storefrontCategoryArrow" aria-hidden="true"><ArrowRight size={15} /></span>
              </span>
            </button>
          ))}
        </div>
      ) : <p className="storefrontCategoriesEmpty">No categories yet.</p>}
    </main>
  );
}
