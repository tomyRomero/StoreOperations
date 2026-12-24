# The build runs on the machine's own platform, whatever it builds for: the published app runs on any of
# them, so the compiler never runs under emulation
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restored before the code is copied, so a change in the code doesn't download the packages again
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY StoreOps.Api/StoreOps.Api.csproj StoreOps.Api/packages.lock.json StoreOps.Api/
RUN dotnet restore StoreOps.Api --locked-mode

COPY StoreOps.Api StoreOps.Api
RUN dotnet publish StoreOps.Api --no-restore --configuration Release -p:UseAppHost=false --output /app

# A crashing .NET process signals itself to stop, and a container's first process ignores that signal. Without
# a small init in front, an API that refuses to start keeps running instead of exiting
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble AS init
RUN apt-get update && apt-get install --yes --no-install-recommends tini

# No shell or package manager. SQL Server's client needs ICU, and the store's time zones need tzdata,
# which the "extra" image has
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled-extra
WORKDIR /app
COPY --from=build /app .
COPY --from=init /usr/bin/tini-static /tini
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["/tini", "--", "dotnet", "StoreOps.Api.dll"]
