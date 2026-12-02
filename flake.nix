{
  description = "Shared OpenSpec schema, agent skills and working rules for my personal projects";

  inputs = {
    # nixpkgs pins the OpenSpec CLI, and so the text of the openspec-* skills
    # the flake generates from it.
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

    # Used only by the check that evaluates flakeModules.default.
    flake-parts.url = "github:hercules-ci/flake-parts";
    flake-parts.inputs.nixpkgs-lib.follows = "nixpkgs";
  };

  outputs = { self, nixpkgs, flake-parts }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
      packagesFor = pkgs: self.packages.${pkgs.stdenv.hostPlatform.system};

      inherit (nixpkgs) lib;
      inherit (lib.importJSON ./flows.json) flows;

      # The one version source. A release bumps it in the commit it tags.
      inherit (lib.importJSON ./lets/package.json) version;

      # Only the folders a release is built from, so a change elsewhere, such
      # as to the README, does not make a new release.
      releaseSource = lib.fileset.toSource {
        root = ./.;
        fileset = lib.fileset.unions [ ./schemas ./skills ./overlays ];
      };

      # Only the pnpm workspace, so a skill edit does not rebuild the CLI.
      # Every workspace package must be here, or the lockfile does not match.
      workspaceSource = lib.fileset.toSource {
        root = ./.;
        fileset = lib.fileset.unions [
          ./package.json ./pnpm-workspace.yaml ./pnpm-lock.yaml ./tsconfig.json ./lets
        ];
      };

      # The workspace's dependencies from pnpm-lock.yaml. When the lockfile
      # changes, set hash to lib.fakeHash, build, and copy in the hash Nix
      # prints.
      pnpmDepsFor = pkgs: pkgs.fetchPnpmDeps {
        pname = "lets-spec";
        version = "0.0.0";
        src = workspaceSource;
        fetcherVersion = 4;
        # Fetch esbuild's and TypeScript's binaries for every system above,
        # so the hash is the same on each. pnpm fetches only the host's
        # unless told.
        pnpmInstallFlags = [ "--os=linux,darwin" "--cpu=x64,arm64" ];
        hash = "sha256-AWK0RKZy8BxSAkvWvlzw8CN2JPzBoorwrEfeUtnvnws=";
      };

      app = pkgs: name: description: {
        type = "app";
        meta.description = description;
        program = "${(packagesFor pkgs).default}/bin/${name}";
      };
    in
    {
      flakeModules.default = import ./nix/flake-module.nix { inherit self flows; };

      packages = forAllSystems (pkgs: let
        pnpmDeps = pnpmDepsFor pkgs;

        # The pinned CLI, without its check for npm updates.
        openspec = pkgs.symlinkJoin {
          name = "openspec-${pkgs.openspec.version}";
          paths = [ pkgs.openspec ];
          nativeBuildInputs = [ pkgs.makeWrapper ];
          postBuild = "wrapProgram $out/bin/openspec --set OPENSPEC_NO_UPDATE_CHECK 1";
        };

        # The openspec-* skills for the workflows in build/openspec.json.
        openspec-skills = pkgs.runCommand "openspec-skills-${pkgs.openspec.version}"
          { nativeBuildInputs = [ pkgs.openspec pkgs.nodejs_26 ]; }
          ''
            export HOME="$TMPDIR"
            node ${./build/generate-skills.mjs} ${./build/openspec.json} "$out"
          '';

        # What lets sync copies and creates for one flow.
        release = flow: let recipe = flows.${flow}; in
          pkgs.runCommand "lets-spec-release" { nativeBuildInputs = [ pkgs.nodejs_26 ]; } ''
            node ${./build/build-release.mjs} ${releaseSource} ${openspec-skills} $out \
              ${lib.concatStringsSep "," recipe.schemas} \
              ${lib.escapeShellArgs recipe.skills}
          '';

        # The lets bundle esbuild makes, in libexec. It keeps its
        # #!/usr/bin/env node, because the tarball ships it as it is. It is
        # built once for each change to the workspace.
        bundles = pkgs.stdenv.mkDerivation {
          pname = "lets-bundles";
          version = "0.0.0";
          src = workspaceSource;
          nativeBuildInputs = [ pkgs.nodejs_26 pkgs.pnpm pkgs.pnpmConfigHook ];
          inherit pnpmDeps;
          dontPatchShebangs = true;
          buildPhase = ''
            runHook preBuild
            pnpm --filter lets build
            runHook postBuild
          '';
          installPhase = ''
            runHook preInstall
            install -Dm755 -t $out/libexec lets/dist/*
            runHook postInstall
          '';
        };

        # One program: its bundle, in libexec, and a bin/<name> that runs it
        # with Node 26.
        program = name: pkgs.runCommand name
          { nativeBuildInputs = [ pkgs.makeWrapper ]; meta.mainProgram = name; }
          ''
            install -Dm755 ${bundles}/libexec/${name} $out/libexec/${name}
            makeWrapper ${pkgs.nodejs_26}/bin/node $out/bin/${name} \
              --add-flags $out/libexec/${name}
          '';

        # The lets bundle.
        lets-bundle = program "lets";

        # The release's version, the OpenSpec CLI that generated its
        # openspec-* skills, and the commit it was built from.
        releaseJson = pkgs.writeText "release.json" (builtins.toJSON {
          inherit version;
          openspec = pkgs.openspec.version;
          commit = self.rev or "dirty";
        });

        # The lets command. It reads release.json, beside libexec/. The bundle
        # is copied, not linked, because Node finds release.json from the
        # bundle's real path. A new commit changes only release.json, so it
        # never rebuilds the bundle.
        lets-cli = pkgs.runCommand "lets-${version}"
          { nativeBuildInputs = [ pkgs.makeWrapper ]; meta.mainProgram = "lets"; }
          ''
            install -Dm755 ${lets-bundle}/libexec/lets $out/libexec/lets
            install -Dm644 ${releaseJson} $out/release.json
            makeWrapper ${pkgs.nodejs_26}/bin/node $out/bin/lets \
              --add-flags $out/libexec/lets
          '';

        # lets, bound to one release.
        lets = flow:
          pkgs.runCommand "lets"
            { nativeBuildInputs = [ pkgs.makeWrapper ]; }
            ''
              makeWrapper ${lets-cli}/bin/lets $out/bin/lets \
                --set WORKFLOW_RELEASE ${release flow} \
                --prefix PATH : ${lib.makeBinPath [ pkgs.git ]}
            '';

        # The folder the release tarball is made from: the lets bundle, one
        # release for every flow, and the declaration file a backlog
        # provider plugin is written against. Its release.json is the one
        # lets-cli carries.
        dist = pkgs.runCommand "lets-spec-dist" { } ''
          mkdir -p $out/bin $out/releases
          cp ${lets-cli}/libexec/lets $out/bin/lets
          install -Dm644 ${./lets/types/backlog-provider.d.ts} $out/types/backlog-provider.d.ts
          ${lib.concatMapStringsSep "\n" (flow: "cp -R ${release flow} $out/releases/${flow}") (lib.attrNames flows)}
          cp ${lets-cli}/release.json $out/release.json
        '';

        # What a project's dev shell needs from this repo: lets, Node for
        # lets, and the gh the skills call. The project installs the OpenSpec
        # CLI itself.
        bundle = flow: pkgs.buildEnv {
          name = "lets-spec-${flow}";
          paths = [ (lets flow) pkgs.gh pkgs.nodejs_26 ];
        };
      in
        { inherit openspec openspec-skills lets-cli dist; default = bundle "standard"; }
        // lib.genAttrs (lib.attrNames flows) bundle);

      apps = forAllSystems (pkgs: {
        lets = app pkgs "lets" "The lets-spec command. lets sync sets up this project, copies in the skills, and warns about anything to fix";
      });

      checks = forAllSystems (pkgs: {
        # Builds the package for every flow, so a broken recipe never
        # reaches a project.
        flows = pkgs.linkFarmFromDrvs "every-flow"
          (map (flow: (packagesFor pkgs).${flow}) (lib.attrNames flows));

        # The smoke test sets up a project with the packaged commands, to
        # prove the wrappers find the release, and that the pinned OpenSpec
        # CLI works with the result. The bundle has no OpenSpec CLI, so the
        # check adds the one the release records.
        commands = pkgs.runCommand "commands-check"
          {
            nativeBuildInputs = [ pkgs.git pkgs.yq-go pkgs.jq pkgs.nodejs_26 pkgs.pnpm pkgs.pnpmConfigHook (packagesFor pkgs).default (packagesFor pkgs).openspec ];
            pnpmDeps = pnpmDepsFor pkgs;
          }
          ''
            export HOME="$TMPDIR" OPENSPEC_TELEMETRY=0
            cp -R ${self} repo
            chmod -R u+w repo
            (cd repo && pnpmConfigHook)
            mkdir project
            cd project
            git init --quiet
            # The first run creates the project's files.
            lets sync >/dev/null 2>&1
            # A context the pinned OpenSpec CLI must pass on to agents.
            yq -i '.context = "CONTEXT-MARKER"' openspec/config.yaml
            lets sync 2>warnings
            if [ -s warnings ]; then cat warnings >&2; exit 1; fi
            # lets sync copies the skills in. It does not link them.
            [ ! -L .agents/skills/openspec-propose ]
            [ -f .agents/skills/openspec-propose/SKILL.md ]
            [ -f .claude/skills/lets-verify-contracts/SKILL.md ]
            # Agents read the rules from AGENTS.md, through CLAUDE.md for Claude.
            grep -q '^## Workflow$' CLAUDE.md
            # Once the project commits the copies, the check passes.
            git add -A
            lets sync --check
            # The packaged lets prints the version in lets/package.json.
            [ "$(lets --version)" = ${version} ]
            # It warns when the OpenSpec CLI on PATH is older than the one
            # its release.json records, and is silent when it is newer.
            fake() {
              mkdir -p "../fake-$1"
              printf '#!/bin/sh\n%s\n' "$2" > "../fake-$1/openspec"
              chmod +x "../fake-$1/openspec"
            }
            fake older 'echo 0.0.1'
            fake newer 'echo 999.0.0'
            fake broken 'exit 1'
            PATH="$PWD/../fake-older:$PATH" lets sync 2>warnings >/dev/null
            grep -qF "the OpenSpec CLI on PATH is 0.0.1, older than ${pkgs.openspec.version}, which this release's openspec-* skills were generated from. Upgrade it to ${pkgs.openspec.version} or later." warnings
            PATH="$PWD/../fake-newer:$PATH" lets sync 2>warnings >/dev/null
            if grep -q "OpenSpec CLI" warnings; then cat warnings >&2; exit 1; fi
            # An openspec that exits non-zero, as a broken mise shim does,
            # counts as missing.
            PATH="$PWD/../fake-broken:$PATH" lets sync 2>warnings >/dev/null
            grep -qF 'the OpenSpec CLI is not on PATH, and the openspec-* skills need it.' warnings
            if PATH="$PWD/../fake-broken:$PATH" lets sync --check 2>warnings; then
              echo "lets sync --check passed with a broken OpenSpec CLI." >&2
              exit 1
            fi
            grep -qF 'lets-spec: the OpenSpec CLI is not on PATH.' warnings

            openspec new change gate </dev/null >/dev/null 2>&1
            openspec instructions brainstorm --change gate </dev/null >instructions 2>stderr
            if grep -i warning stderr || ! grep -q CONTEXT-MARKER instructions; then
              echo "The pinned OpenSpec CLI did not read openspec/config.yaml." >&2
              cat stderr >&2
              exit 1
            fi
            # A standard project also gets lets-minimal, for chores and
            # small stories, and the skill that sets up its backlog.
            [ -f openspec/schemas/lets-minimal/schema.yaml ]
            [ -f .agents/skills/lets-setup-backlog/SKILL.md ]
            # With no delegate config, the packaged lets answers as the
            # default it carries.
            [ "$(lets delegate step instructions --for review-build | jq -r .resolver)" = subagent ]

            # A minimal project gets the minimal schema and only its skills.
            cd ..
            mkdir minimal
            cd minimal
            git init --quiet
            minimal=${(packagesFor pkgs).minimal}
            $minimal/bin/lets sync >/dev/null 2>&1
            $minimal/bin/lets sync 2>warnings
            if [ -s warnings ]; then cat warnings >&2; exit 1; fi
            [ "$(yq -r .schema openspec/config.yaml)" = lets-minimal ]
            [ -f openspec/schemas/lets-minimal/schema.yaml ]
            [ ! -e openspec/schemas/lets-standard ]
            [ -f .agents/skills/lets-verify-contracts/SKILL.md ]
            [ ! -e .agents/skills/lets-review-plan ]
            openspec new change small </dev/null >/dev/null 2>&1
            # Write to a file: the CLI spins if a reader such as grep -q
            # closes the pipe early.
            openspec instructions brainstorm --change small </dev/null >instructions 2>&1
            grep -qF '**Why:**' instructions
            touch "$out"
          '';

        # The folder the release tarball is made from. Run its lets as a
        # project would after installing the tarball: one script, run by the
        # project's own node, with no node_modules.
        dist = let
          dist = (packagesFor pkgs).dist;
          names = lib.concatStringsSep "\n" (lib.sort (a: b: a < b) (lib.attrNames flows));
        in pkgs.runCommand "dist-check"
          { nativeBuildInputs = [ pkgs.nodejs_26 pkgs.git pkgs.jq (packagesFor pkgs).openspec ]; }
          ''
            export HOME="$TMPDIR"
            [ "$(ls ${dist}/bin)" = lets ]
            [ -x ${dist}/bin/lets ]
            [ "$(head -n 1 ${dist}/bin/lets)" = '#!/usr/bin/env node' ]
            [ ! -e ${dist}/node_modules ]
            [ ! -e ${dist}/contrib ]
            [ ! -e ${dist}/tests ]
            [ ! -e ${dist}/resolvers ]
            [ "$(ls ${dist}/releases)" = "${names}" ]
            [ "$(jq -r .openspec ${dist}/release.json)" = "${pkgs.openspec.version}" ]
            # A plugin author copies the declaration file alone, so it
            # depends on no other file.
            [ -f ${dist}/types/backlog-provider.d.ts ]
            if grep -qE '^[[:space:]]*import[[:space:]]' ${dist}/types/backlog-provider.d.ts; then exit 1; fi
            if grep -q '/// <reference' ${dist}/types/backlog-provider.d.ts; then exit 1; fi
            mkdir project
            cd project
            git init --quiet
            export LETS_SPEC_FLOW=minimal
            # The build sandbox has no /usr/bin/env, so node runs the script.
            [ "$(node ${dist}/bin/lets --version)" = ${version} ]
            node ${dist}/bin/lets sync >/dev/null 2>stderr
            if grep -qi 'openspec' stderr; then cat stderr >&2; exit 1; fi
            grep -q 'schema: lets-minimal' openspec/config.yaml
            git add -A
            node ${dist}/bin/lets sync --check
            # With nothing else installed or configured, the tarball's lets
            # answers as the default, which is part of it.
            [ "$(node ${dist}/bin/lets delegate step instructions --for review-build | jq -r .resolver)" = subagent ]
            # The bundle finds and loads a backlog provider plugin: the
            # test's fake plugin, its types stripped, once by path and once
            # as an import-only package that only the lets config's folder
            # can reach.
            strip='const fs = require("node:fs"); fs.writeFileSync(process.argv[2], require("node:module").stripTypeScriptTypes(fs.readFileSync(process.argv[1], "utf8")));'
            mkdir -p .lets node_modules/@acme/lets-jira
            node -e "$strip" ${./tests/backlog/fixtures/fake-plugin.ts} .lets/jira.mjs
            echo '{}' > .lets/fake-plugin.json
            printf 'version: 4\nbacklog:\n  provider: ./jira.mjs\n' > .lets/config.yaml
            [ "$(node ${dist}/bin/lets backlog key ACME-1)" = '{"key":"ACME-1","label":"ACME-1"}' ]
            node -e "$strip" ${./tests/backlog/fixtures/fake-plugin.ts} node_modules/@acme/lets-jira/index.js
            echo '{}' > node_modules/@acme/lets-jira/fake-plugin.json
            echo '{"name":"@acme/lets-jira","type":"module","exports":{".":{"import":"./index.js"}}}' > node_modules/@acme/lets-jira/package.json
            printf "version: 4\nbacklog:\n  provider: '@acme/lets-jira'\n" > .lets/config.yaml
            [ "$(node ${dist}/bin/lets backlog key ACME-1)" = '{"key":"ACME-1","label":"ACME-1"}' ]
            grep -q '"event":"parseKey"' node_modules/@acme/lets-jira/fake-plugin.log
            touch "$out"
          '';

        # The Node tests and the type check. The unit tests use fakes, so
        # no harness runs here. The OpenSpec tests run the real OpenSpec
        # CLI on each schema. The contract checks run the real gh's --help,
        # to see that each gh command the texts name is one it knows.
        node-tests = pkgs.runCommand "node-tests"
          {
            nativeBuildInputs = [ pkgs.nodejs_26 pkgs.pnpm pkgs.pnpmConfigHook pkgs.git pkgs.gh (packagesFor pkgs).openspec ];
            pnpmDeps = pnpmDepsFor pkgs;
          }
          ''
            cp -R ${self} repo
            chmod -R u+w repo
            cd repo
            export HOME="$TMPDIR"
            pnpmConfigHook
            # Node's runner expands the glob itself. It does not take a folder.
            node --test "tests/**/*.test.ts"
            pnpm check
            touch "$out"
          '';

        # A flake-parts project can import the module, choose its flow and
        # skills mode, and read the packages and shell hook those give.
        flake-module = let
          system = pkgs.stdenv.hostPlatform.system;
          consumerInputs = { inherit nixpkgs; self = { inputs = consumerInputs; outPath = ./.; }; };
          consumer = flake-parts.lib.mkFlake { inputs = consumerInputs; } {
            systems = [ system ];
            imports = [ self.flakeModules.default ];
            perSystem = { config, pkgs, ... }: {
              letsSpec = { flow = "standard"; skills = "ignored"; };
              devShells.default = pkgs.mkShell {
                packages = config.letsSpec.packages;
                shellHook = config.letsSpec.shellHook;
              };
              legacyPackages.letsSpecPackages = config.letsSpec.packages;
            };
          };
          shell = consumer.devShells.${system}.default;
          hook = pkgs.writeText "shell-hook" shell.shellHook;
          modulePackages = lib.concatMapStringsSep " " toString consumer.legacyPackages.${system}.letsSpecPackages;
        in pkgs.runCommand "flake-module-check" { nativeBuildInputs = [ pkgs.git ]; } ''
          export HOME="$TMPDIR"
          # The project installs the OpenSpec CLI, so the module must not.
          for package in ${modulePackages}; do
            if [ -e "$package/bin/openspec" ]; then
              echo "The module's packages supply the OpenSpec CLI: $package/bin/openspec" >&2
              exit 1
            fi
          done
          lets="$(grep -o '/nix/store/[^ "'"'"';]*/bin/lets' ${hook} | head -n 1)"
          # The module wraps lets to pass on the skills mode.
          if ! grep -q "LETS_SPEC_SKILLS.*ignored" "$lets"; then
            echo "The shell hook's lets does not set LETS_SPEC_SKILLS=ignored." >&2
            cat ${hook} "$lets" >&2
            exit 1
          fi
          # In CI the hook syncs nothing, so lets sync --check sees the
          # committed tree. Elsewhere it syncs.
          mkdir project
          cd project
          git init --quiet
          CI=true bash ${hook}
          if [ -n "$(ls -A | grep -Fvx .git)" ]; then
            echo "With CI set, the shell hook wrote files:" >&2
            ls -A >&2
            exit 1
          fi
          CI= bash ${hook} >/dev/null 2>&1
          [ -f AGENTS.md ] || { echo "Without CI, the shell hook did not sync." >&2; exit 1; }
          touch "$out"
        '';
      });

      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          packages = [ (packagesFor pkgs).openspec pkgs.nodejs_26 pkgs.pnpm ];
        };
      });
    };
}
