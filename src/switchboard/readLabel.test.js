import { readLabel } from "./readLabel";

const COUNTS = "Counts only";
const UNREADABLE = "Returns record values: (could not read the field list)";

describe("readLabel (7b.1 s11; s13, contract revision 5)", () => {
  test("COUNT() and COUNT(x) are counts only", () => {
    expect(readLabel("SELECT COUNT() FROM Contact")).toBe(COUNTS);
    expect(readLabel("SELECT COUNT(Id) FROM Contact WHERE Email = null")).toBe(COUNTS);
    expect(readLabel("select count() from Contact")).toBe(COUNTS);
    expect(readLabel("  \n SELECT COUNT() FROM Contact")).toBe(COUNTS);
  });

  test("aggregates, with or without an alias, are counts only", () => {
    expect(readLabel("SELECT SUM(Amount) total, AVG(Amount), MIN(CloseDate) first, MAX(CloseDate), COUNT_DISTINCT(AccountId) FROM Opportunity"))
      .toBe(COUNTS);
  });

  test("Id, CreatedDate and LastModifiedDate are counts only", () => {
    expect(readLabel("SELECT Id, CreatedDate, LastModifiedDate FROM Contribution__c LIMIT 50")).toBe(COUNTS);
    expect(readLabel("SELECT id, createddate FROM Contact")).toBe(COUNTS);
  });

  test("revision 5: the IWH verification example returns record values, the API Id it groups on", () => {
    expect(readLabel("SELECT actblue__APIID__c, COUNT(Id) FROM Opportunity WHERE actblue__APIID__c != null GROUP BY actblue__APIID__c HAVING COUNT(Id) > 1"))
      .toBe("Returns record values: actblue__APIID__c");
  });

  test("revision 5: a grouped field returns its values, one per group", () => {
    expect(readLabel("SELECT Status__c, COUNT(Id) n FROM Contribution__c WHERE CreatedDate = LAST_N_DAYS:30 GROUP BY Status__c"))
      .toBe("Returns record values: Status__c");
    expect(readLabel("SELECT CALENDAR_MONTH(CreatedDate) m, COUNT(Id) FROM Contribution__c GROUP BY CALENDAR_MONTH(CreatedDate)"))
      .toBe("Returns record values: CALENDAR_MONTH(CreatedDate)");
    expect(readLabel("SELECT Account.Type, Stage__c, COUNT(Id) FROM Opportunity GROUP BY Account.Type, Stage__c HAVING COUNT(Id) > 1 ORDER BY Stage__c"))
      .toBe("Returns record values: Account.Type, Stage__c");
    expect(readLabel("SELECT LeadSource, COUNT(Id) FROM Lead GROUP BY ROLLUP(LeadSource)")).toBe("Returns record values: LeadSource");
  });

  test("any other field returns record values, named", () => {
    expect(readLabel("SELECT Id, Email, Phone FROM Contact LIMIT 10")).toBe("Returns record values: Email, Phone");
    expect(readLabel("SELECT Status__c, Amount__c, COUNT(Id) FROM Contribution__c GROUP BY Status__c"))
      .toBe("Returns record values: Status__c, Amount__c");
  });

  test("a GROUP BY with only aggregates selected stays counts only", () => {
    expect(readLabel("SELECT COUNT(Id), MAX(CreatedDate) FROM Contribution__c GROUP BY Status__c")).toBe(COUNTS);
  });

  test("relationship fields, toLabel and FORMAT return record values", () => {
    expect(readLabel("SELECT Id, Account.Name FROM Contact")).toBe("Returns record values: Account.Name");
    expect(readLabel("SELECT toLabel(Status__c) FROM Contribution__c")).toBe("Returns record values: toLabel(Status__c)");
    expect(readLabel("SELECT FORMAT(Amount) amt FROM Opportunity")).toBe("Returns record values: FORMAT(Amount)");
  });

  test("subqueries, TYPEOF and FIELDS() always return record values", () => {
    expect(readLabel("SELECT Id, (SELECT Id FROM Contacts) FROM Account")).toBe("Returns record values: (SELECT Id FROM Contacts)");
    expect(readLabel("SELECT FIELDS(ALL) FROM Contact LIMIT 200")).toBe("Returns record values: FIELDS(ALL)");
    expect(readLabel("SELECT TYPEOF What WHEN Account THEN Phone ELSE Name END FROM Event"))
      .toMatch(/^Returns record values: TYPEOF What/);
  });

  test("a FROM inside a string or a subquery is not the query's own", () => {
    expect(readLabel("SELECT COUNT() FROM Contact WHERE Description = 'came FROM the web, by hand'")).toBe(COUNTS);
    expect(readLabel("SELECT Id, (SELECT Email FROM Contacts) FROM Account")).toBe("Returns record values: (SELECT Email FROM Contacts)");
    expect(readLabel("SELECT COUNT() FROM Contact WHERE Name = 'O\\'Brien, FROM'")).toBe(COUNTS);
  });

  test("a list it can't read says so, as record values", () => {
    expect(readLabel("SELECT FROM Contact")).toBe(UNREADABLE);
    expect(readLabel("SELECT Id")).toBe(UNREADABLE);
    expect(readLabel("UPDATE Contact")).toBe(UNREADABLE);
    expect(readLabel("SELECT Id,, Name FROM Contact")).toBe(UNREADABLE);
    expect(readLabel(undefined)).toBe(UNREADABLE);
  });
});
