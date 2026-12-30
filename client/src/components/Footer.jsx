import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, PackageCheck, ShoppingBag } from "lucide-react";
import "./Footer.css";

const links = [
  { title: "Explore", items: [["Home", "/"], ["Shop sweets", "/shop"], ["Categories", "/#home-categories"], ["Our Story", "/#home-story"]] },
  { title: "Customer care", items: [["Track your order", "/orders"], ["Your shopping cart", "/cart"], ["Shipping policy", "/policy/shipping"], ["Refund policy", "/policy/refund"]] },
];

export default function Footer() {
  return (
    <footer className="bws-footer" id="contact">
      <div className="bws-footer-inner">
        <div className="bws-footer-main">
          <div className="bws-footer-brand">
            <Link to="/" className="bws-footer-logo" aria-label="Bartwal Sweet Shop home"><span aria-hidden="true">✦</span><div><strong>BARTWAL</strong><small>SWEET SHOP</small></div></Link>
            <p>Traditional Indian sweets, thoughtfully brought together for every celebration and everyday moment.</p>
            <Link to="/shop" className="bws-footer-cta">Explore the collection <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          {links.map(({ title, items }) => (
            <nav className="bws-footer-column" aria-label={title} key={title}>
              <h2>{title}</h2>
              {items.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}
            </nav>
          ))}
          <div className="bws-footer-column bws-footer-service">
            <h2>Contact &amp; delivery</h2>
            <div className="bws-footer-location"><MapPin size={18} aria-hidden="true" /><span>Dehradun, Uttarakhand</span></div>
            <div className="bws-footer-location"><MapPin size={18} aria-hidden="true" /><span>Haridwar, Uttarakhand</span></div>
            <p>Check availability for your delivery address at checkout.</p>
            <Link to="/cart" className="bws-footer-service-link"><ShoppingBag size={16} aria-hidden="true" /> Check delivery</Link>
            <Link to="/orders" className="bws-footer-service-link"><PackageCheck size={16} aria-hidden="true" /> Order support</Link>
          </div>
        </div>
        <div className="bws-footer-bottom">
          <span>© {new Date().getFullYear()} Bartwal Sweet Shop.</span>
          <nav aria-label="Legal policies"><Link to="/policy/privacy">Privacy policy</Link><Link to="/policy/terms">Terms policy</Link></nav>
        </div>
      </div>
    </footer>
  );
}
