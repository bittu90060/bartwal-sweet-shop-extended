import {
  useState,
  useEffect,
  useCallback,
} from "react";

import { api, errorText } from "../api";

import { useToast } from "../components/Feedback";

// ========================================
// DATA FETCHING HOOK
// ========================================

export default function useData(url) {
  const { notify } = useToast();

  const [revision, setRevision] =
    useState(0);

  const [result, setResult] =
    useState(null);

  // ========================================
  // LOAD API DATA
  // ========================================

  useEffect(() => {
    let active = true;

    if (!url) {
      return;
    }

    async function loadData() {
      try {
        const response = await api.get(url);

        if (!active) {
          return;
        }

        setResult({
          url,

          revision,

          data: response,

          error: "",
        });

      } catch (err) {
        if (!active) {
          return;
        }

        const message = String(
          errorText(err) ||
          err?.message ||
          "Unable to load data."
        );

        setResult({
          url,

          revision,

          data: null,

          error: message,
        });

        notify(
          "Unable to load requested information.",
          "error"
        );
      }
    }

    loadData();

    // Ignore responses from older requests.

    return () => {
      active = false;
    };

  }, [
    url,
    revision,
    notify,
  ]);

  // ========================================
  // RETRY API REQUEST
  // ========================================

  const retry = useCallback(() => {
    setRevision(
      (previous) => previous + 1
    );
  }, []);

  // ========================================
  // CURRENT REQUEST STATE
  // ========================================

  const currentResult =
    Boolean(url) &&
    result?.url === url &&
    result?.revision === revision;

  const data = currentResult
    ? result.data
    : null;

  const error = currentResult
    ? result.error
    : "";

  const loading =
    Boolean(url) && !currentResult;

  // ========================================
  // RETURN DATA CONTROLS
  // ========================================

  return [
    data,
    error,
    loading,
    retry,
  ];
}