import React from "react";
import { Link } from "react-router-dom";
import "./Footer.css";


export default function Footer() {
  return (
      <footer>
        {["privacy", "terms", "refund", "shipping"].map((x) => (
          <Link key={x} to={"/policy/" + x}>
            {x} policy
          </Link>
        ))}
      </footer>
  );
}
