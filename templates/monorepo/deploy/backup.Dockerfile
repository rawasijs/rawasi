# What takes the backups (backup.sh): the database's own image, so its tools are always of the
# version that is running, and rclone for the files and the copy off this server.
# rawasi:engine postgresql
FROM postgres:16-alpine
# rawasi:engine-end postgresql
# rawasi:engine mysql
# FROM mysql:8.4
# rawasi:engine-end mysql
# rawasi:engine mariadb
# FROM mariadb:11.8
# rawasi:engine-end mariadb
COPY --from=rclone/rclone:1 /usr/local/bin/rclone /usr/local/bin/rclone
COPY deploy/backup.sh /usr/local/bin/backup
RUN chmod +x /usr/local/bin/backup
ENTRYPOINT ["backup"]
CMD ["loop"]
