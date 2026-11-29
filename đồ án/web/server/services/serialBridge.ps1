param(
    [string]$Port = "COM5",
    [int]$Baud = 115200
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

try {
    $sp = New-Object System.IO.Ports.SerialPort $Port, $Baud, 'None', 8, 'One'
    $sp.Encoding = [System.Text.Encoding]::UTF8
    $sp.ReadTimeout = 1000
    $sp.Open()
    [Console]::Out.WriteLine("CONNECTED:" + $Port)
    [Console]::Out.Flush()

    while ($sp.IsOpen) {
        try {
            $line = $sp.ReadLine()
            if ($line) {
                [Console]::Out.WriteLine($line)
                [Console]::Out.Flush()
            }
        } catch [System.TimeoutException] {
            # timeout is fine, keep looping
        } catch {
            break
        }
    }
} catch {
    [Console]::Error.WriteLine("SERIAL_ERROR:" + $_.Exception.Message)
} finally {
    if ($sp -and $sp.IsOpen) {
        $sp.Close()
        $sp.Dispose()
    }
}

