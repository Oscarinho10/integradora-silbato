def ramaActual() {
    def rama = env.BRANCH_NAME ?: env.GIT_BRANCH ?: ''
    return rama.replaceFirst(/^(origin|refs\/heads)\//, '')
}

def ambiente() {
    return ['test', 'prod'].contains(ramaActual()) ? ramaActual() : null
}

def proyectoCompose() {
    return ambiente() == 'prod' ? 'silbato' : 'silbato-test'
}

def archivoCompose() {
    return ambiente() == 'prod' ? 'docker-compose.prod.yml' : 'docker-compose.yml'
}

def credencialEntorno() {
    return ambiente() == 'prod' ? 'silbato-env' : 'silbato-test-env'
}

def tagImagen() {
    return ambiente() == 'prod' ? 'latest' : "test-${env.BUILD_NUMBER}"
}

pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {
        DOCKER_BUILDKIT = '1'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'git rev-parse --short HEAD > .build-version'
            }
        }

        stage('Backend · install & test') {
            when { expression { ambiente() != 'prod' } }
            options { timeout(time: 12, unit: 'MINUTES') }
            steps {
                dir('service') {
                    sh 'npm ci --no-audit --no-fund'
                    sh 'npx prisma generate'
                    sh 'npm run build'
                    sh 'npm test -- --runInBand --passWithNoTests'
                }
            }
        }

        stage('Frontend · lint & build') {
            steps {
                dir('client') {
                    sh 'npm ci --no-audit --no-fund'
                    sh 'npm run lint'
                    script {
                        def basePath = ambiente() == 'prod' ? '/front3/' : '/'
                        def apiBase = ambiente() == 'prod' ? '/front3/api' : '/api'
                        withEnv(["VITE_BASE_PATH=${basePath}", "VITE_API_BASE_URL=${apiBase}"]) {
                            sh 'npm run build'
                        }
                    }
                }
            }
        }

        stage('Docker · build') {
            when { expression { ambiente() != null } }
            steps {
                script {
                    def composeProject = proyectoCompose()
                    def composeFile = archivoCompose()
                    def imageTag = tagImagen()
                    def credentialId = credencialEntorno()
                    withCredentials([file(credentialsId: credentialId, variable: 'ENV_SOURCE')]) {
                        withEnv([
                            "COMPOSE_PROJECT_NAME=${composeProject}",
                            "STACK_NAME=${composeProject}",
                            "IMAGE_TAG=${imageTag}"
                        ]) {
                            sh """
                                docker compose --parallel 1 \\
                                    --project-name \"${composeProject}\" \\
                                    --file ${composeFile} \\
                                    --env-file \"\$ENV_SOURCE\" \\
                                    build
                            """
                        }
                    }
                }
            }
        }

        stage('Desplegar · test') {
            when { expression { ambiente() == 'test' } }
            steps {
                withCredentials([file(credentialsId: 'silbato-test-env', variable: 'ENV_SOURCE')]) {
                    withEnv(["IMAGE_TAG=${tagImagen()}", 'STACK_NAME=silbato-test']) {
                        sh '''
                            docker compose --project-name silbato-test \
                                --file docker-compose.yml \
                                --env-file "$ENV_SOURCE" \
                                up -d --no-build --remove-orphans --wait --wait-timeout 180
                        '''
                    }
                }
            }
        }

        stage('Smoke test · test interno') {
            when { expression { ambiente() == 'test' } }
            steps {
                withCredentials([file(credentialsId: 'silbato-test-env', variable: 'ENV_SOURCE')]) {
                    withEnv(["IMAGE_TAG=${tagImagen()}", 'STACK_NAME=silbato-test']) {
                        sh '''
                            for attempt in $(seq 1 20); do
                                if docker compose --project-name silbato-test \
                                    --file docker-compose.yml --env-file "$ENV_SOURCE" \
                                    exec -T service node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"; then
                                    echo 'API de test de Silbato está saludable en la red aislada.'
                                    exit 0
                                fi
                                sleep 3
                            done
                            echo 'Smoke test interno de Silbato test falló.' >&2
                            exit 1
                        '''
                    }
                }
            }
        }

        stage('Desplegar · producción') {
            when { expression { ambiente() == 'prod' } }
            steps {
                withCredentials([file(credentialsId: 'silbato-env', variable: 'ENV_SOURCE')]) {
                    withEnv(["IMAGE_TAG=${tagImagen()}", 'STACK_NAME=silbato']) {
                        sh '''
                            docker compose --project-name silbato \
                                --file docker-compose.prod.yml \
                                --env-file "$ENV_SOURCE" \
                                up -d --no-build --remove-orphans --wait --wait-timeout 180
                            docker exec nginx nginx -s reload
                        '''
                    }
                }
            }
        }

        stage('Smoke test · HTTPS producción') {
            when { expression { ambiente() == 'prod' } }
            steps {
                sh '''
                    DOMAIN=proyectos-ec2.duckdns.org
                    for attempt in $(seq 1 15); do
                        page=$(curl -fsS --max-time 10 --resolve "$DOMAIN:443:127.0.0.1" \
                            "https://$DOMAIN/front3/" || true)
                        if [ -n "$page" ]; then
                            js=$(printf '%s\n' "$page" | awk -F '"' '/<script/{print $4; exit}')
                            css=$(printf '%s\n' "$page" | awk -F '"' '/rel="stylesheet"/{print $4; exit}')
                            health=$(curl -fsS --max-time 10 --resolve "$DOMAIN:443:127.0.0.1" \
                                "https://$DOMAIN/front3/api/health" || true)
                            if [ -n "$js" ] && [ -n "$css" ] && \
                                curl -fsS --max-time 10 --resolve "$DOMAIN:443:127.0.0.1" \
                                    "https://$DOMAIN/front3/manifest.webmanifest" >/dev/null \
                                && curl -fsS --max-time 10 --resolve "$DOMAIN:443:127.0.0.1" \
                                    "https://$DOMAIN/front3/sw.js" >/dev/null \
                                && curl -fsS --max-time 10 --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN$js" >/dev/null \
                                && curl -fsS --max-time 10 --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN$css" >/dev/null \
                                && printf '%s' "$health" | grep -q '"status":"ok"'; then
                                echo 'Silbato frontend, assets y API responden correctamente por HTTPS.'
                                exit 0
                            fi
                        fi
                        sleep 2
                    done
                    echo 'Smoke test HTTPS de Silbato falló.' >&2
                    exit 1
                '''
            }
        }
    }

    post {
        always {
            script {
                if (ambiente() == 'test') {
                    withCredentials([file(credentialsId: 'silbato-test-env', variable: 'ENV_SOURCE')]) {
                        sh '''
                            docker compose --project-name silbato-test \
                                --file docker-compose.yml \
                                --env-file "$ENV_SOURCE" \
                                down --volumes --remove-orphans || true
                        '''
                    }
                }
            }
        }
        success {
            echo "Silbato terminó correctamente desde ${ramaActual()} (${env.GIT_COMMIT})."
        }
        failure {
            echo "Pipeline de Silbato falló desde ${ramaActual()}; revisa las etapas anteriores."
        }
    }
}
