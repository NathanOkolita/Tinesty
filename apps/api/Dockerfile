# Build from repository root: docker build -f apps/api/Dockerfile .
FROM --platform=$BUILDPLATFORM golang:1.24.7-alpine3.22 AS build
ARG TARGETOS
ARG TARGETARCH
WORKDIR /src/apps/api
COPY apps/api/go.mod apps/api/go.sum* ./
RUN go mod download
COPY apps/api ./
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /out/word-shuffle-api ./cmd/api \
    && CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /out/tinesty-migrate ./cmd/migrate \
    && CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /out/tinesty-worker ./cmd/worker

FROM alpine:3.22.1 AS runner
RUN apk add --no-cache ca-certificates \
    && addgroup -S -g 10001 wordshuffle \
    && adduser -S -D -H -u 10001 -G wordshuffle wordshuffle
COPY --from=build /out/word-shuffle-api /usr/local/bin/word-shuffle-api
COPY --from=build /out/tinesty-migrate /usr/local/bin/tinesty-migrate
COPY --from=build /out/tinesty-worker /usr/local/bin/tinesty-worker
COPY apps/web/public/dictionary/licenses /usr/share/licenses/word-slide-dictionary
USER wordshuffle
EXPOSE 3001 9464
ENTRYPOINT ["/usr/local/bin/word-shuffle-api"]
