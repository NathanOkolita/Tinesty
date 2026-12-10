# API observability

The Go API emits OpenTelemetry metrics in Prometheus format on port `9464` at
`/metrics`. The development Compose stack binds this endpoint to localhost only:

```sh
curl http://127.0.0.1:9464/metrics
```

Metrics include request counts, request latency, request and response sizes,
active requests, HTTP errors, and privacy-safe daily unique API visits. All HTTP
metrics use bounded method, matched-route, and status-code attributes.
`word_slide_api_daily_unique_visits` is the exact current UTC-day gauge backed
by Postgres; `word_slide_api_unique_visits_total` counts newly observed visits
within the current API process lifetime.

The client creates a random installation-local visitor token. The API never puts
that token in metric attributes. It stores only an HMAC digest and UTC date in
Postgres; the unique database key deduplicates across replicas and restarts.
Health probes without a visitor token are not counted. An in-process cache avoids
repeated database writes.

In EKS, configure the OpenTelemetry Collector Prometheus receiver to scrape pod
port `9464` and export to the selected metrics backend. The annotations and named
metrics port are included in `k8s/api.yaml`.
