# Diagram layout fixtures

Unfixed input for `aif diagrams fix`. `page.md` is this file after fixing.

## alt-else

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt file exists
    Page->>Host: open it
    Host->>Disk: read bytes
  else file is missing
    Host-->>Page: not found
  end
```

## opt

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: save
  opt backup is due
    Host->>Disk: copy old file
  end
```

## loop

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  loop every five minutes
    Page->>Host: autosave
    Host->>Disk: write
  end
```

## break

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: open
  break lock is held
    Host-->>Page: refused
  end
  Host->>Disk: read
```

## par

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  par log the event
    Page->>Host: log
  and write the file
    Host->>Disk: write
  and refresh the screen
    Host-->>Page: progress
  end
```

## critical

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  critical take the lock
    Page->>Host: acquire
  option lock is stale
    Host-->>Page: ask to take over
  option disk is read-only
    Host-->>Page: fail
  end
```

## three-level-nesting

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  loop every queued save
    alt model changed
      Page->>Host: encode
      opt file is large
        Host->>Disk: write in batches
      end
    else nothing changed
      Host-->>Page: skipped
    end
  end
```

## siblings

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  opt first
    Page->>Host: one
  end
  opt second
    Host->>Disk: two
  end
  opt third
    Page->>Host: three
  end
  loop fourth
    Host->>Disk: four
  end
```

## box-on-the-right

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: ask
  alt disk has room
    Host->>Disk: write
  else disk is full
    Disk-->>Host: error
  end
```

## long-titles

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt the file changed on disk since the last time the page read it
    Page->>Host: warn
  else the file is exactly as it was when the page last read it
    Host->>Disk: write
  end
```

## long-title-narrow-box

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  opt only when the person has asked for a manual save from the menu
    Page->>Page: mark it
  end
```

## title-with-br

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt save succeeded<br/>and backup rotated
    Page->>Host: done
  else save failed<br/>keep the old file
    Host->>Disk: restore
  end
```

## untitled

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt
    Page->>Host: one
  else
    Page->>Host: two
  end
  loop
    Host->>Disk: three
  end
```

## two-parts

```mermaid
sequenceDiagram
  participant Page
  participant Host
  alt yes
    Page->>Host: go
  else no
    Host-->>Page: stop
  end
```

## six-parts

```mermaid
sequenceDiagram
  participant User
  participant Page
  participant Host
  participant Disk
  participant Backup
  participant Log
  User->>Page: click save
  alt online
    Page->>Host: save
    Host->>Disk: write
    loop each backup
      Disk->>Backup: copy
      Backup->>Log: record
    end
  else offline
    Page-->>User: try later
  end
```

## note-first

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt first thing is a note
    Note over Page,Host: nothing is sent yet
    Page->>Host: now send
  else first thing is a self message
    Host->>Host: check
  end
```

## self-message-first

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  loop until done
    Page->>Page: count what is left
    Page->>Host: next batch
  end
```

## long-messages

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt the usual path
    Page->>Host: send every transaction in batches of five hundred rows
    Host->>Disk: write a temporary file, flush it, then rename it over the target
  else the other path
    Host-->>Page: a typed failure with a plain message and no file content
  end
```

## autonumber-activation

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  autonumber
  Page->>+Host: open
  alt found
    Host->>+Disk: read
    Disk-->>-Host: bytes
  else missing
    Host-->>Page: none
  end
  Host-->>-Page: done
```

## rect-background

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  rect rgba(128, 128, 128, 0.15)
    Page->>Host: inside a shaded area
    opt still works
      Host->>Disk: write
    end
  end
```

## actors-and-grouped-parts

```mermaid
sequenceDiagram
  actor User
  box Desktop app
    participant Page
    participant Host
  end
  User->>Page: open
  alt allowed
    Page->>Host: read
  else refused
    Page-->>User: message
  end
```

## close-guard

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: turn the close guard on
  Host->>Host: hold the close
  Host-->>Page: close requested
  alt save is running
    Page->>Page: wait for it
  else unsaved changes
    Page->>Disk: save
    opt person picks Discard
      Page->>Host: quit
    end
  end
```

## self-message-middle

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: ask
  Host->>Host: check the request against what is allowed
  Host->>Disk: read
  Disk->>Disk: seek
```

## skipped-lifelines

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  participant Backup
  participant Log
  Page->>Disk: over one
  Page->>Backup: over two lifelines
  Log-->>Page: all the way back across everything
  alt over one inside a box
    Host->>Backup: copy
  end
```

## activation-bars

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>+Host: open the file the person picked
  Host->>+Host: take the lock
  Host->>+Disk: read
  Disk-->>-Host: bytes
  Host-->>-Host: locked
  Page->>Disk: peek past the busy host
  Host-->>-Page: done
```
