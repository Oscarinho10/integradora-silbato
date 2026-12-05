pipeline {
    agent any

    options {
        timestamps()
        buildDiscarder(logRotator(numToKeepStr: '20'))
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {
        COMPOSE_PROJECT_NAME = 'silbato'
        DOCKER_BUILDKIT    = '1'
        APP_DIR            = '/opt/silbato'
        ENV_FILE_CRED      = 'silbato-env'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'git rev-parse --short HEAD > .build-version'
            }
        }

        stage('Backend · install & test') {
            steps {
                dir('service') {
                    sh 'npm ci'
                    sh 'npx prisma generate'
                    sh 'npm run build'
                    sh 'npm test -- --runInBand --passWithNoTests'
                }
            }
        }

        stage('Frontend · install & build') {
            steps {
                dir('client') {
                    sh 'npm ci'
                    sh 'npm run build'
                }
            }
        }

        stage('Docker · build') {
            steps {
                sh 'docker compose build'
            }
        }

        stage('Deploy · test') {
            when { branch 'develop' }
            steps {
                withCredentials([file(credentialsId: env.ENV_FILE_CRED, variable: 'ENV_SOURCE')]) {
                    sh '''
                        mkdir -p "$APP_DIR/test"
                        cp "$ENV_SOURCE" "$APP_DIR/test/.env"
                        cp docker-compose.yml "$APP_DIR/test/"
                        cd "$APP_DIR/test"
                        docker compose --env-file .env -p silbato-test up -d --build
                        docker compose -p silbato-test exec -T service npx prisma migrate deploy
                    '''
                }
            }
        }

        stage('Smoke test · test') {
            when { branch 'develop' }
            steps {
                sh '''
                    for i in $(seq 1 20); do
                        if curl -fsS https://test-silbato.duckdns.org/api/health; then
                            exit 0
                        fi
                        sleep 5
                    done
                    echo "Smoke test falló" >&2
                    exit 1
                '''
            }
        }

        stage('Deploy · producción') {
            when { branch 'main' }
            steps {
                withCredentials([file(credentialsId: env.ENV_FILE_CRED, variable: 'ENV_SOURCE')]) {
                    sh '''
                        mkdir -p "$APP_DIR/prod"
                        cp "$ENV_SOURCE" "$APP_DIR/prod/.env"
                        cp docker-compose.yml "$APP_DIR/prod/"
                        cd "$APP_DIR/prod"
                        docker compose --env-file .env -p silbato up -d --build
                        docker compose -p silbato exec -T service npx prisma migrate deploy
                    '''
                }
            }
        }

        stage('Smoke test · producción') {
            when { branch 'main' }
            steps {
                sh '''
                    for i in $(seq 1 20); do
                        if curl -fsS https://silbato.duckdns.org/api/health; then
                            exit 0
                        fi
                        sleep 5
                    done
                    echo "Smoke test de producción falló" >&2
                    exit 1
                '''
            }
        }
    }

    post {
        success {
            echo "Silbato desplegado desde ${env.BRANCH_NAME} (${env.GIT_COMMIT})"
        }
        failure {
            echo 'Pipeline falló. Revisar logs de build y contenedores.'
        }
        always {
            sh 'docker image prune -f --filter "until=72h" || true'
        }
    }
}
