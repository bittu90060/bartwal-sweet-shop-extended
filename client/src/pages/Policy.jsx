import React from "react";
import { useParams } from "react-router-dom";
import useData from "../hooks/useData";
import "./Policy.css";

export default function Policy() {
  const { slug } = useParams();
  const [p, e] = useData("/pages/" + slug);

  return (
    <section className="policy-page orders-page">
      <h1>{p?.title || slug}</h1>

      <p>
        {p?.content || e || "Policy not published yet."}
      </p>
    </section>
  );
}