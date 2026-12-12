#define AppName "BTD Hotel OS"
#define AppVersion "1.0.0"

[Setup]
AppId={{AC7852A8-3B4D-44C7-B2B0-E9E6F76BE5F1}
AppName={#AppName}
AppVersion={#AppVersion}
DefaultDirName={autopf}\BTD Hotel OS
DefaultGroupName={#AppName}
OutputDir=output
OutputBaseFilename=setup
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
Uninstallable=yes

[Files]
Source: "build\app\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\BTD Hotel OS\Start Hotel OS"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\scripts\start-hotel-ops.ps1"""; WorkingDir: "{app}"
Name: "{autoprograms}\BTD Hotel OS\Stop Hotel OS"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\scripts\stop-hotel-ops.ps1"""; WorkingDir: "{app}"
Name: "{autoprograms}\BTD Hotel OS\Uninstall"; Filename: "{uninstallexe}"

[Run]
Filename: "{app}\node.exe"; Parameters: """{app}\node_modules\drizzle-kit\bin.cjs"" migrate"; WorkingDir: "{app}"; StatusMsg: "Applying hotel database migrations..."; Flags: waituntilterminated
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\scripts\start-hotel-ops.ps1"""; WorkingDir: "{app}"; Description: "Start BTD Hotel OS now"; Flags: postinstall nowait skipifsilent

[UninstallDelete]
Type: files; Name: "{app}\.env"
Type: files; Name: "{app}\database-url.tmp"

[Code]
var
  DatabasePage: TInputQueryWizardPage;

function UrlEncode(const Value: string): string;
var
  Utf8Value: AnsiString;
  I, ByteValue: Integer;
begin
  Utf8Value := UTF8Encode(Value);
  Result := '';
  for I := 1 to Length(Utf8Value) do
  begin
    ByteValue := Ord(Utf8Value[I]);
    if ((ByteValue >= Ord('A')) and (ByteValue <= Ord('Z'))) or
       ((ByteValue >= Ord('a')) and (ByteValue <= Ord('z'))) or
       ((ByteValue >= Ord('0')) and (ByteValue <= Ord('9'))) or
       (ByteValue = Ord('-')) or (ByteValue = Ord('_')) or
       (ByteValue = Ord('.')) or (ByteValue = Ord('~')) then
      Result := Result + Chr(ByteValue)
    else
      Result := Result + '%' + IntToHex(ByteValue, 2);
  end;
end;

function GetDatabaseUrl: string;
var
  Host: string;
begin
  Host := Trim(DatabasePage.Values[0]);
  if (Pos(':', Host) > 0) and (Pos('[', Host) <> 1) then
    Host := '[' + Host + ']';
  Result :=
    'mysql://' + UrlEncode(Trim(DatabasePage.Values[3])) + ':' +
    UrlEncode(DatabasePage.Values[4]) + '@' + Host + ':' +
    Trim(DatabasePage.Values[1]) + '/' + UrlEncode(Trim(DatabasePage.Values[2]));
end;

procedure InitializeWizard;
begin
  DatabasePage := CreateInputQueryPage(
    wpSelectDir,
    'MySQL database connection',
    'Connect this installation to your existing MySQL server.',
    'Enter an existing database and a dedicated account with schema migration privileges.'
  );
  DatabasePage.Add('MySQL host or IP address:', False);
  DatabasePage.Add('MySQL port:', False);
  DatabasePage.Add('Database name:', False);
  DatabasePage.Add('Database username:', False);
  DatabasePage.Add('Database password:', True);
  DatabasePage.Values[0] := '127.0.0.1';
  DatabasePage.Values[1] := '3306';
  DatabasePage.Values[2] := 'hotel_ops';
  DatabasePage.Values[3] := 'hotel_ops';
  DatabasePage.Edits[4].Password := True;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  Port: Integer;
begin
  Result := True;
  if CurPageID = DatabasePage.ID then
  begin
    if (Trim(DatabasePage.Values[0]) = '') or
       (Trim(DatabasePage.Values[2]) = '') or
       (Trim(DatabasePage.Values[3]) = '') or
       (DatabasePage.Values[4] = '') then
    begin
      MsgBox('Enter the MySQL host, database name, username, and password.', mbError, MB_OK);
      Result := False;
      Exit;
    end;

    Port := StrToIntDef(Trim(DatabasePage.Values[1]), 0);
    if (Port < 1) or (Port > 65535) then
    begin
      MsgBox('Enter a MySQL port between 1 and 65535.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  DatabaseUrlFile, EnvironmentFile, PowerShellPath, Parameters: string;
  ResultCode: Integer;
begin
  if CurStep = ssPostInstall then
  begin
    DatabaseUrlFile := ExpandConstant('{app}\database-url.tmp');
    EnvironmentFile := ExpandConstant('{app}\.env');
    SaveStringToFile(DatabaseUrlFile, GetDatabaseUrl + #13#10, False);
    PowerShellPath := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
    Parameters :=
      '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' +
      ExpandConstant('{app}\configure.ps1') + '" -DatabaseUrlFile "' +
      DatabaseUrlFile + '" -EnvironmentFile "' + EnvironmentFile + '"';
    if not Exec(PowerShellPath, Parameters, ExpandConstant('{app}'), SW_HIDE,
        ewWaitUntilTerminated, ResultCode) or (ResultCode <> 0) then
      RaiseException('Could not securely write the local application configuration.');
  end;
end;
